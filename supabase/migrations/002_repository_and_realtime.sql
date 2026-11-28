-- Apply after 001. Service-key access remains server-only. Demo mode is not production authentication.
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS assessment_incomplete boolean NOT NULL DEFAULT false;
ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS escalated_at timestamptz;
ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS delivery_status text NOT NULL DEFAULT 'not_configured'
 CHECK (delivery_status IN ('not_configured','pending','sent','failed','unknown'));
ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS delivery_attempted_at timestamptz;
ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS delivery_error text;
ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS delivery_message_id text;
ALTER TABLE public.audit_log ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS district text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('asha','anm','mo','admin'));
CREATE UNIQUE INDEX IF NOT EXISTS alerts_one_per_visit ON public.alerts(visit_id);
CREATE INDEX IF NOT EXISTS ashas_profile ON public.ashas(profile_id);
CREATE INDEX IF NOT EXISTS beneficiaries_asha ON public.beneficiaries(asha_id);
CREATE TABLE IF NOT EXISTS public.settings (
 profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 urgent_escalation_minutes integer NOT NULL DEFAULT 10 CHECK (urgent_escalation_minutes BETWEEN 1 AND 1440),
 refer_escalation_minutes integer NOT NULL DEFAULT 1440 CHECK (refer_escalation_minutes BETWEEN 1 AND 10080),
 notification_channel text NOT NULL DEFAULT 'none' CHECK (notification_channel IN ('none','telegram')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.villages ENABLE ROW LEVEL SECURITY;
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated,service_role;

-- SECURITY DEFINER helpers avoid recursive policies while keeping the search path pinned.
CREATE OR REPLACE FUNCTION private.actor_context()
RETURNS TABLE(profile_id uuid,role text,facility_id uuid,district text,asha_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p.id,p.role,p.facility_id,coalesce(p.district,f.district),a.id
 FROM public.profiles p LEFT JOIN public.facilities f ON f.id=p.facility_id
 LEFT JOIN public.ashas a ON a.profile_id=p.id WHERE p.id=(SELECT auth.uid());
$$;
CREATE OR REPLACE FUNCTION private.can_read_asha(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM private.actor_context() actor JOIN public.ashas a ON a.id=target
 LEFT JOIN public.facilities f ON f.id=a.facility_id WHERE actor.role='admin'
 OR (actor.role='asha' AND actor.asha_id=a.id)
 OR (actor.role='anm' AND actor.facility_id=a.facility_id)
 OR (actor.role='mo' AND actor.district IS NOT NULL AND actor.district=f.district));
$$;
CREATE OR REPLACE FUNCTION private.can_read_facility(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM private.actor_context() actor JOIN public.facilities f ON f.id=target
 WHERE actor.role='admin' OR actor.facility_id=target OR (actor.role='mo' AND actor.district=f.district));
$$;
REVOKE ALL ON FUNCTION private.actor_context(),private.can_read_asha(uuid),private.can_read_facility(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.actor_context(),private.can_read_asha(uuid),private.can_read_facility(uuid) TO authenticated,service_role;

DROP POLICY IF EXISTS profiles_read ON public.profiles;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated
 USING (id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM private.actor_context() a WHERE a.role='admin') OR (EXISTS(SELECT 1 FROM private.actor_context() a WHERE a.role IN ('anm','mo')) AND private.can_read_facility(facility_id)));
DROP POLICY IF EXISTS facilities_read ON public.facilities;
CREATE POLICY facilities_read ON public.facilities FOR SELECT TO authenticated USING (private.can_read_facility(id));
DROP POLICY IF EXISTS villages_read ON public.villages;
CREATE POLICY villages_read ON public.villages FOR SELECT TO authenticated USING (private.can_read_facility(facility_id));
DROP POLICY IF EXISTS ashas_read ON public.ashas;
CREATE POLICY ashas_read ON public.ashas FOR SELECT TO authenticated USING (private.can_read_asha(id));
DROP POLICY IF EXISTS beneficiaries_read ON public.beneficiaries;
CREATE POLICY beneficiaries_read ON public.beneficiaries FOR SELECT TO authenticated USING (private.can_read_asha(asha_id));
DROP POLICY IF EXISTS visits_read ON public.visits;
CREATE POLICY visits_read ON public.visits FOR SELECT TO authenticated USING (private.can_read_asha(asha_id));
DROP POLICY IF EXISTS alerts_read ON public.alerts;
CREATE POLICY alerts_read ON public.alerts FOR SELECT TO authenticated USING
 (EXISTS (SELECT 1 FROM public.visits v WHERE v.id=visit_id AND private.can_read_asha(v.asha_id)));
DROP POLICY IF EXISTS audit_read ON public.audit_log;
CREATE POLICY audit_read ON public.audit_log FOR SELECT TO authenticated USING
 (user_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM private.actor_context() a WHERE a.role='admin'));
DROP POLICY IF EXISTS settings_read ON public.settings;
CREATE POLICY settings_read ON public.settings FOR SELECT TO authenticated USING
 (profile_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM private.actor_context() a WHERE a.role='admin'));
-- Authenticated clients may read permitted rows, but cannot change risk, identities or audit entries.
REVOKE ALL ON public.profiles,public.facilities,public.villages,public.ashas,public.beneficiaries,public.visits,public.alerts,public.audit_log,public.settings FROM anon,authenticated;
GRANT SELECT ON public.profiles,public.facilities,public.villages,public.ashas,public.beneficiaries,public.visits,public.alerts,public.audit_log,public.settings TO authenticated;
GRANT ALL ON public.profiles,public.facilities,public.villages,public.ashas,public.beneficiaries,public.visits,public.alerts,public.audit_log,public.settings TO service_role;

-- Risk is supplied by the server's deterministic engine, never by an untrusted browser/model.
-- This RPC is executable only by the service role. Insertion + alert + audit are one transaction.
CREATE OR REPLACE FUNCTION public.asha_confirm_visit(payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v public.visits; a public.alerts; worker public.ashas; person public.beneficiaries;
 actor uuid; minutes integer; settings_row public.settings;
BEGIN
 IF nullif(payload->>'confirmed_at','') IS NULL THEN RAISE EXCEPTION 'Explicit confirmation required'; END IF;
 IF payload->>'risk_level' NOT IN ('Normal','Refer','Urgent') OR payload->>'risk_level' IS NULL THEN RAISE EXCEPTION 'Invalid risk level'; END IF;
 SELECT * INTO person FROM public.beneficiaries WHERE id=(payload->>'beneficiary_id')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown beneficiary'; END IF;
 SELECT * INTO worker FROM public.ashas WHERE id=(payload->>'asha_id')::uuid;
 IF NOT FOUND OR worker.id IS DISTINCT FROM person.asha_id THEN RAISE EXCEPTION 'Beneficiary is not assigned to this ASHA'; END IF;
 actor:=worker.profile_id;
 INSERT INTO public.visits(id,client_id,beneficiary_id,asha_id,visit_date,raw_transcript,language,audio_path,structured,field_confidence,corrections,confirmed_at,risk_level,risk_reasons,rule_version,assessment_incomplete,created_at,synced_at)
 VALUES (coalesce((payload->>'id')::uuid,gen_random_uuid()),(payload->>'client_id')::uuid,person.id,worker.id,
 (payload->>'confirmed_at')::timestamptz,payload->>'raw_transcript',payload->>'language',NULL,
 coalesce(payload->'structured','{}'),coalesce(payload->'field_confidence','{}'),payload->'corrections',
 (payload->>'confirmed_at')::timestamptz,payload->>'risk_level',coalesce(payload->'risk_reasons','[]'),payload->>'rule_version',
 coalesce((payload->>'assessment_incomplete')::boolean,false),now(),now())
 ON CONFLICT (client_id) DO NOTHING RETURNING * INTO v;
 IF NOT FOUND THEN
  SELECT * INTO v FROM public.visits WHERE client_id=(payload->>'client_id')::uuid;
  IF v.asha_id IS DISTINCT FROM worker.id OR v.beneficiary_id IS DISTINCT FROM person.id THEN RAISE EXCEPTION 'Client ID conflicts with another identity'; END IF;
  SELECT * INTO a FROM public.alerts WHERE visit_id=v.id;
  RETURN jsonb_build_object('visit',to_jsonb(v),'alert',CASE WHEN a.id IS NULL THEN NULL ELSE to_jsonb(a) END,'created',false);
 END IF;
 IF v.risk_level IN ('Refer','Urgent') THEN
  SELECT * INTO settings_row FROM public.settings WHERE profile_id=worker.anm_id;
  minutes:=CASE WHEN v.risk_level='Urgent' THEN coalesce(settings_row.urgent_escalation_minutes,10) ELSE coalesce(settings_row.refer_escalation_minutes,1440) END;
  INSERT INTO public.alerts(visit_id,level,escalate_at,delivery_status)
  VALUES(v.id,v.risk_level,now()+make_interval(mins=>minutes),CASE WHEN settings_row.notification_channel='telegram' THEN 'pending' ELSE 'not_configured' END)
  RETURNING * INTO a;
 END IF;
 INSERT INTO public.audit_log(user_id,action,table_name,record_id,old_data,new_data,details)
 VALUES(actor,'VISIT_CONFIRMED','visits',v.id,NULL,to_jsonb(v),jsonb_build_object('rule_version',v.rule_version,'risk_level',v.risk_level));
 RETURN jsonb_build_object('visit',to_jsonb(v),'alert',CASE WHEN a.id IS NULL THEN NULL ELSE to_jsonb(a) END,'created',true);
END;
$$;
CREATE OR REPLACE FUNCTION public.asha_update_alert(p_alert_id uuid,p_action text,p_actor_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.alerts; previous jsonb; actor public.profiles; worker public.ashas; target_status text;
BEGIN
 IF p_action NOT IN ('acknowledge','refer','close') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 SELECT * INTO actor FROM public.profiles WHERE id=p_actor_id;
 IF NOT FOUND OR actor.role NOT IN ('anm','mo','admin') THEN RAISE EXCEPTION 'Supervisor role required'; END IF;
 SELECT * INTO a FROM public.alerts WHERE id=p_alert_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Alert not found'; END IF;
 SELECT w.* INTO worker FROM public.ashas w JOIN public.visits v ON v.asha_id=w.id WHERE v.id=a.visit_id;
 IF actor.role='anm' AND actor.facility_id IS DISTINCT FROM worker.facility_id THEN RAISE EXCEPTION 'Outside facility scope'; END IF;
 IF actor.role='mo' AND NOT EXISTS(SELECT 1 FROM public.facilities f WHERE f.id=worker.facility_id AND f.district=coalesce(actor.district,(SELECT district FROM public.facilities WHERE id=actor.facility_id))) THEN RAISE EXCEPTION 'Outside district scope'; END IF;
 target_status:=CASE p_action WHEN 'acknowledge' THEN 'acknowledged' WHEN 'refer' THEN 'referred' ELSE 'closed' END;
 IF a.status=target_status THEN RETURN to_jsonb(a); END IF;
 IF a.status='closed' THEN RAISE EXCEPTION 'Closed alerts cannot be reopened by this action'; END IF;
 previous:=to_jsonb(a);
 UPDATE public.alerts SET status=target_status,updated_at=now(),
 acknowledged_at=CASE WHEN p_action='acknowledge' THEN coalesce(acknowledged_at,now()) ELSE acknowledged_at END,
 acknowledged_by=CASE WHEN p_action='acknowledge' THEN coalesce(acknowledged_by,p_actor_id) ELSE acknowledged_by END
 WHERE id=p_alert_id RETURNING * INTO a;
 INSERT INTO public.audit_log(user_id,action,table_name,record_id,old_data,new_data,details)
 VALUES(p_actor_id,'ALERT_'||upper(p_action),'alerts',a.id,previous,to_jsonb(a),jsonb_build_object('status',a.status));
 RETURN to_jsonb(a);
END;
$$;
REVOKE ALL ON FUNCTION public.asha_confirm_visit(jsonb),public.asha_update_alert(uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.asha_confirm_visit(jsonb),public.asha_update_alert(uuid,text,uuid) TO service_role;

-- Row subscriptions require actual Supabase Auth. Public demo broadcast carries no patient data.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN
  IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='alerts') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='visits') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.visits; END IF;
 END IF;
END $$;
CREATE OR REPLACE FUNCTION public.asha_broadcast_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM realtime.send(jsonb_build_object('at',now()),'records-changed','asha-demo-records',false);
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.asha_broadcast_change() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS asha_visits_changed ON public.visits;
CREATE TRIGGER asha_visits_changed AFTER INSERT OR UPDATE OR DELETE ON public.visits FOR EACH STATEMENT EXECUTE FUNCTION public.asha_broadcast_change();
DROP TRIGGER IF EXISTS asha_alerts_changed ON public.alerts;
CREATE TRIGGER asha_alerts_changed AFTER INSERT OR UPDATE OR DELETE ON public.alerts FOR EACH STATEMENT EXECUTE FUNCTION public.asha_broadcast_change();
