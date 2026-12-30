import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID, uuid4

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from httpx import RequestError
from postgrest import APIError
from supabase import create_client

load_dotenv(Path(__file__).with_name(".env"))
app = Flask(__name__)
required_settings = ("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
missing_settings = [name for name in required_settings if not os.environ.get(name, "").strip()]
if missing_settings:
    raise RuntimeError("Missing required environment variables: " + ", ".join(missing_settings))
supabase = create_client(*(os.environ[name].strip() for name in required_settings))

EVENT = "id,organizer_id,title,capacity,status"
REGISTRATION = "id,user_id,event_id,created_at"


@app.after_request
def allow_cross_origin(response):
    if request.path.startswith("/api/"):
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


@app.errorhandler(APIError)
def database_error(error):
    if error.code == "23505":
        return {"error": "Already registered for this event"}, 409
    if error.code == "23503":
        return {"error": "User or event not found"}, 404
    if error.code == "PT409":
        return {"error": "Event is closed or full"}, 409
    app.logger.error("Supabase error %s: %s", error.code, error.message)
    return {"error": "Database request failed"}, 502


@app.errorhandler(RequestError)
def connection_error(error):
    app.logger.exception("Could not reach Supabase")
    return {"error": "Database unavailable"}, 503


@app.errorhandler(404)
def not_found(error):
    return {"error": "Resource not found"}, 404


def parse_id(value):
    try:
        return str(UUID(value)) if isinstance(value, str) else None
    except ValueError:
        return None


def find_event(event_id):
    rows = supabase.table("events").select(EVENT).eq("id", str(event_id)).limit(1).execute().data
    return rows[0] if rows else None


@app.get("/")
def index():
    return {"service": "CampusConnect API", "health": "/health", "events": "/api/events"}


@app.get("/health")
def health():
    # Liveness only: temporary database outages should not trigger restarts.
    return {"status": "ok"}


@app.get("/api/events")
def events():
    return jsonify(supabase.table("events").select(EVENT).order("title").execute().data)


@app.get("/api/events/<uuid:event_id>")
def event_details(event_id):
    event = find_event(event_id)
    if not event:
        return {"error": "Event not found"}, 404
    return jsonify(event)


@app.post("/api/registrations")
def register():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return {"error": "Expected a JSON object"}, 400
    user_id = parse_id(body.get("user_id"))
    event_id = parse_id(body.get("event_id"))
    if not user_id or not event_id:
        return {"error": "user_id and event_id must be UUIDs"}, 400

    event = find_event(event_id)
    if not event:
        return {"error": "Event not found"}, 404
    if not supabase.table("users").select("id").eq("id", user_id).limit(1).execute().data:
        return {"error": "User not found"}, 404

    duplicate = (
        supabase.table("registrations").select("id")
        .eq("event_id", event_id).eq("user_id", user_id).limit(1).execute()
    )
    if duplicate.data:
        return {"error": "Already registered for this event"}, 409
    if (event["status"] or "").lower() != "open":
        return {"error": "Event is closed"}, 409
    if event["capacity"] is not None:
        result = (
            supabase.table("registrations").select("id", count="exact", head=True)
            .eq("event_id", event_id).execute()
        )
        if result.count is None:
            return {"error": "Could not check capacity"}, 502
        if result.count >= event["capacity"]:
            return {"error": "Event is full"}, 409

    registration = {
        "id": str(uuid4()),
        "user_id": user_id,
        "event_id": event_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    result = supabase.table("registrations").insert(registration).execute()
    return jsonify(result.data[0]), 201


@app.delete("/api/registrations/<uuid:registration_id>")
def deregister(registration_id):
    """Cancel one registration through the same Supabase client as registration."""
    user_id = parse_id(request.args.get("user_id"))
    if not user_id:
        return {"error": "Provide a valid user_id UUID in the query string"}, 400

    table = supabase.table("registrations")
    existing = (
        table.select("id").eq("id", str(registration_id)).eq("user_id", user_id)
        .limit(1).execute().data
    )
    if not existing:
        return {"error": "Registration not found or could not be deleted"}, 404
    table.delete().eq("id", str(registration_id)).eq("user_id", user_id).execute()
    still_exists = (
        table.select("id").eq("id", str(registration_id)).eq("user_id", user_id)
        .limit(1).execute().data
    )
    if still_exists:
        return {"error": "Supabase row-level security blocked this cancellation. Add a DELETE policy for the registrations table before retrying."}, 403
    return {"id": str(registration_id), "user_id": user_id, "deleted": True}


@app.get("/api/me/registrations")
def my_registrations():
    user_id = parse_id(request.args.get("user_id"))
    if not user_id:
        return {"error": "Provide a valid user_id UUID in the query string"}, 400
    result = (
        supabase.table("registrations").select(f"{REGISTRATION},events({EVENT})")
        .eq("user_id", user_id).order("created_at", desc=True).execute()
    )
    return jsonify(result.data)


@app.get("/api/events/<uuid:event_id>/registrations")
def attendees(event_id):
    if not find_event(event_id):
        return {"error": "Event not found"}, 404
    result = (
        supabase.table("registrations").select(REGISTRATION)
        .eq("event_id", str(event_id)).order("created_at").execute()
    )
    return jsonify(result.data)


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", "5000")))
