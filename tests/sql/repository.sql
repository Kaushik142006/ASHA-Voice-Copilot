\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.facilities(id,name,district) VALUES
('a0000000-0000-0000-0000-000000000001','Fictional PHC One','District One'),
('a0000000-0000-0000-0000-000000000002','Fictional PHC Two','District Two');
INSERT INTO public.profiles(id,full_name,role,facility_id) VALUES
('c0000000-0000-0000-0000-000000000001','Demo ANM','anm','a0000000-0000-0000-0000-000000000001'),
('c0000000-0000-0000-0000-000000000002','Demo ASHA One','asha','a0000000-0000-0000-0000-000000000001'),
('c0000000-0000-0000-0000-000000000003','Demo ASHA Two','asha','a0000000-0000-0000-0000-000000000002');
INSERT INTO public.ashas(id,profile_id,full_name,facility_id,anm_id) VALUES
('d0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000002','Demo ASHA One','a0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000002','c0000000-0000-0000-0000-000000000003','Demo ASHA Two','a0000000-0000-0000-0000-000000000002',NULL);
INSERT INTO public.beneficiaries(id,full_name,asha_id) VALUES
('e0000000-0000-0000-0000-000000000001','Fictional Woman One','d0000000-0000-0000-0000-000000000001'),
('e0000000-0000-0000-0000-000000000002','Fictional Woman Two','d0000000-0000-0000-0000-000000000002');
DO $$
DECLARE result jsonb; again jsonb; payload jsonb; failed boolean:=false;
BEGIN
 payload:=jsonb_build_object('client_id','b1000000-0000-4000-8000-000000000001','beneficiary_id','e0000000-0000-0000-0000-000000000001','asha_id','d0000000-0000-0000-0000-000000000001','language','en','confirmed_at',now(),'structured',jsonb_build_object('bp_systolic',118,'bp_diastolic',76,'hemoglobin',6.2,'gestation_months',7,'symptoms','[]'::jsonb),'risk_level','Urgent','risk_reasons','["HB_CRITICAL"]'::jsonb,'rule_version','1.0');
 BEGIN PERFORM public.asha_confirm_visit(payload-'confirmed_at');EXCEPTION WHEN OTHERS THEN failed:=true;END;
 IF NOT failed OR (SELECT count(*) FROM public.visits)<>0 THEN RAISE EXCEPTION 'Unconfirmed insert was accepted';END IF;
 result:=public.asha_confirm_visit(payload);again:=public.asha_confirm_visit(payload);
 IF result->>'created'<>'true' OR again->>'created'<>'false' THEN RAISE EXCEPTION 'Idempotency status invalid';END IF;
 IF (SELECT count(*) FROM public.visits)<>1 OR (SELECT count(*) FROM public.alerts)<>1 OR (SELECT count(*) FROM public.audit_log)<>1 THEN RAISE EXCEPTION 'Duplicate visit, alert or audit';END IF;
 failed:=false;
 BEGIN PERFORM public.asha_confirm_visit(jsonb_set(jsonb_set(payload,'{client_id}','"b1000000-0000-4000-8000-000000000002"'),'{asha_id}','"d0000000-0000-0000-0000-000000000002"'));EXCEPTION WHEN OTHERS THEN failed:=true;END;
 IF NOT failed OR (SELECT count(*) FROM public.visits)<>1 THEN RAISE EXCEPTION 'Cross-worker write accepted';END IF;
 PERFORM public.asha_update_alert((result->'alert'->>'id')::uuid,'acknowledge','c0000000-0000-0000-0000-000000000001');
 IF (SELECT count(*) FROM public.audit_log)<>2 THEN RAISE EXCEPTION 'Missing acknowledgement audit';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.alerts WHERE status='acknowledged' AND acknowledged_at IS NOT NULL) THEN RAISE EXCEPTION 'Acknowledgement not saved';END IF;
 IF EXISTS(SELECT 1 FROM realtime.test_events WHERE test_events.payload::text LIKE '%hemoglobin%' OR test_events.payload::text LIKE '%Fictional%') THEN RAISE EXCEPTION 'Patient data leaked into public broadcast';END IF;
END $$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c0000000-0000-0000-0000-000000000002',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.beneficiaries)<>1 OR (SELECT count(*) FROM public.visits)<>1 THEN RAISE EXCEPTION 'ASHA own scope failed';END IF;
 BEGIN INSERT INTO public.visits(client_id,structured) VALUES(gen_random_uuid(),'{}');RAISE EXCEPTION 'Unexpected direct write access';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.asha_confirm_visit('{}');RAISE EXCEPTION 'Unexpected service RPC access';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','c0000000-0000-0000-0000-000000000003',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.beneficiaries)<>1 OR (SELECT count(*) FROM public.visits)<>0 OR (SELECT count(*) FROM public.alerts)<>0 THEN RAISE EXCEPTION 'ASHA can see other worker records';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','c0000000-0000-0000-0000-000000000001',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.beneficiaries)<>1 OR (SELECT count(*) FROM public.alerts)<>1 THEN RAISE EXCEPTION 'ANM facility scope failed';END IF;
END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM * FROM public.visits;RAISE EXCEPTION 'Anonymous read allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.asha_confirm_visit('{}');RAISE EXCEPTION 'Anonymous RPC allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
SELECT 'PASS: atomic save, idempotency, ownership, audit, RLS, service-only RPC, metadata-only broadcast' AS result;

ROLLBACK; -- Fixtures never persist.
