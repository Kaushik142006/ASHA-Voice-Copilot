-- Local-only Supabase compatibility stubs for PostgreSQL migration/RLS tests.
-- These do not simulate hosted websocket delivery or Supabase Auth login.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated,service_role;
CREATE SCHEMA realtime;
CREATE TABLE realtime.test_events(payload jsonb,event text,topic text,is_private boolean);
CREATE FUNCTION realtime.send(payload jsonb,event text,topic text,private boolean) RETURNS void LANGUAGE sql AS $$ INSERT INTO realtime.test_events VALUES(payload,event,topic,private) $$;
CREATE PUBLICATION supabase_realtime;
