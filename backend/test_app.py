import unittest
from types import SimpleNamespace
import os
import runpy
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

# Never load real credentials or initialize a live client in unit tests.
with patch.dict(os.environ, {
    "SUPABASE_URL": "https://example.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_test-placeholder",
}), patch("supabase.create_client"):
    from app import app


class RegistrationTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        self.body = {"user_id": str(uuid4()), "event_id": str(uuid4())}
        db = patch("app.supabase")
        self.table = db.start().table.return_value
        self.addCleanup(db.stop)
        query = self.table.select.return_value
        query.eq.return_value = query
        query.limit.return_value = query
        self.query = query

    def test_health_and_home_do_not_query_database(self):
        self.assertEqual(self.client.get("/health").json, {"status": "ok"})
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["service"], "CampusConnect API")
        self.table.select.assert_not_called()

    def register(self, status="open", count=1):
        self.query.execute.side_effect = [
            SimpleNamespace(data=[{"status": status, "capacity": 2}]),
            SimpleNamespace(data=[{"id": self.body["user_id"]}]),
            SimpleNamespace(data=[]),
            SimpleNamespace(count=count),
        ]
        return self.client.post("/api/registrations", json=self.body)

    def test_created(self):
        self.table.insert.side_effect = lambda row: SimpleNamespace(
            execute=lambda: SimpleNamespace(data=[row])
        )
        response = self.register()
        self.assertEqual(response.status_code, 201)
        for key, value in self.body.items():
            self.assertEqual(response.json[key], value)

    def test_closed_and_full(self):
        self.assertEqual(self.register(status="closed").status_code, 409)
        self.assertEqual(self.register(count=2).status_code, 409)
        self.table.insert.assert_not_called()

    def test_invalid_ids(self):
        self.assertEqual(self.client.get("/api/me/registrations").status_code, 400)
        self.assertEqual(self.client.post("/api/registrations", json={}).status_code, 400)
        self.table.insert.assert_not_called()

    def test_cors(self):
        response = self.client.options("/api/registrations", headers={
            "Origin": "https://example.org",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], "*")
        self.assertIn("POST", response.headers["Access-Control-Allow-Methods"])
        self.assertIn("DELETE", response.headers["Access-Control-Allow-Methods"])
        self.assertIn("Content-Type", response.headers["Access-Control-Allow-Headers"])

    def test_deregister_requires_student_id(self):
        response = self.client.delete(f"/api/registrations/{uuid4()}")
        self.assertEqual(response.status_code, 400)

    def test_deregister_deletes_matching_registration(self):
        registration_id = str(uuid4())
        row = {"id": registration_id, **self.body, "created_at": "2026-01-01T00:00:00Z"}
        query = self.table
        query.eq.return_value = query
        query.select.return_value = query
        query.limit.return_value = query
        query.execute.side_effect = [SimpleNamespace(data=[{"id": registration_id}]), SimpleNamespace(data=None), SimpleNamespace(data=[])]
        query.delete.return_value = query
        response = self.client.delete(
            f"/api/registrations/{registration_id}?user_id={self.body['user_id']}"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["id"], registration_id)
        query.delete.assert_called_once_with()
        self.assertEqual(query.eq.call_count, 2)

    def test_deregister_reports_rls_block_when_row_is_still_visible(self):
        registration_id = str(uuid4())
        query = self.table
        query.eq.return_value = query
        query.select.return_value = query
        query.limit.return_value = query
        query.execute.side_effect = [SimpleNamespace(data=[{"id": registration_id}]), SimpleNamespace(data=None), SimpleNamespace(data=[{"id": registration_id}])]
        query.delete.return_value = query
        response = self.client.delete(
            f"/api/registrations/{registration_id}?user_id={self.body['user_id']}"
        )
        self.assertEqual(response.status_code, 403)
        self.assertIn("row-level security", response.json["error"])


class StartupTests(unittest.TestCase):
    def test_missing_configuration_has_actionable_error(self):
        with patch.dict(os.environ, {}, clear=True), patch("dotenv.load_dotenv"), \
                patch("supabase.create_client") as create_client:
            with self.assertRaisesRegex(RuntimeError, "SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY"):
                runpy.run_path(str(Path(__file__).with_name("app.py")))
            create_client.assert_not_called()

    def test_real_client_initialization_with_placeholder_configuration(self):
        with patch.dict(os.environ, {
            "SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_test-placeholder",
        }), patch("dotenv.load_dotenv"):
            namespace = runpy.run_path(str(Path(__file__).with_name("app.py")))
            client = namespace["app"].test_client()
            self.assertEqual(client.get("/health").status_code, 200)
            self.assertEqual(client.get("/").status_code, 200)


if __name__ == "__main__":
    unittest.main()
