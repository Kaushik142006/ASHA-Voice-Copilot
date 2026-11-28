-- Fictional household metadata for the hackathon. demo_consent is not a legal consent record.
ALTER TABLE public.beneficiaries ADD COLUMN IF NOT EXISTS household text;
ALTER TABLE public.beneficiaries ADD COLUMN IF NOT EXISTS native_names jsonb NOT NULL DEFAULT '{}';
ALTER TABLE public.beneficiaries ADD COLUMN IF NOT EXISTS gestation_months integer;
ALTER TABLE public.beneficiaries ADD COLUMN IF NOT EXISTS demo_consent boolean NOT NULL DEFAULT false;
