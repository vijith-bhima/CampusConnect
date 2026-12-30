-- Required for correctness across Flask, browser clients, and simultaneous requests.
-- Run once in your existing project's Supabase SQL Editor as database owner.
-- No new tables, sample rows, changes to RLS, or changes to existing columns.
-- Existing duplicate registrations cause the transaction to fail without changing data.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS campusconnect_registration_user_event_unique
  ON public.registrations (user_id, event_id);

CREATE OR REPLACE FUNCTION public.campusconnect_guard_registration()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  target public.events%ROWTYPE;
  occupied bigint;
BEGIN
  -- Serialize inserts, removals, moves, closure, and capacity changes on the event row.
  -- Consistent ordering also avoids deadlocks when moving a registration between events.
  IF TG_OP = 'DELETE' THEN
    PERFORM id FROM public.events WHERE id = OLD.event_id FOR UPDATE;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM id FROM public.events WHERE id IN (OLD.event_id, NEW.event_id) ORDER BY id FOR UPDATE;
  ELSE
    PERFORM id FROM public.events WHERE id = NEW.event_id FOR UPDATE;
  END IF;

  SELECT * INTO target FROM public.events WHERE id = NEW.event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = '23503';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.event_id = OLD.event_id AND NEW.user_id = OLD.user_id THEN
    RETURN NEW;
  END IF;
  IF lower(coalesce(target.status, '')) <> 'open' THEN
    RAISE EXCEPTION 'Event is closed' USING ERRCODE = 'PT409';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    SELECT count(*) INTO occupied FROM public.registrations WHERE event_id = NEW.event_id AND id <> OLD.id;
  ELSE
    SELECT count(*) INTO occupied FROM public.registrations WHERE event_id = NEW.event_id;
  END IF;
  IF target.capacity IS NOT NULL AND occupied >= target.capacity THEN
    RAISE EXCEPTION 'Event is full' USING ERRCODE = 'PT409';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.campusconnect_guard_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE occupied bigint;
BEGIN
  -- UPDATE/DELETE already hold the event row lock used by registration writes.
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.registrations WHERE event_id = OLD.id;
    RETURN OLD;
  END IF;
  IF NEW.capacity IS NOT NULL THEN
    SELECT count(*) INTO occupied FROM public.registrations WHERE event_id = NEW.id;
    IF NEW.capacity < 0 OR NEW.capacity < occupied THEN
      RAISE EXCEPTION 'Capacity cannot be lower than current registrations' USING ERRCODE = 'PT409';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.campusconnect_guard_registration() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.campusconnect_guard_event() FROM PUBLIC;

DROP TRIGGER IF EXISTS campusconnect_registration_guard ON public.registrations;
CREATE TRIGGER campusconnect_registration_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.campusconnect_guard_registration();

DROP TRIGGER IF EXISTS campusconnect_event_guard ON public.events;
CREATE TRIGGER campusconnect_event_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.campusconnect_guard_event();

COMMIT;
