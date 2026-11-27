-- ASHA Voice Copilot — Initial Schema
-- Migration: 001_initial_schema
-- ============================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- FACILITIES
-- ============================================================
CREATE TABLE facilities (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  type        TEXT NOT NULL DEFAULT 'phc', -- phc | chc | dh
  district    TEXT,
  state       TEXT NOT NULL DEFAULT 'Maharashtra',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- VILLAGES
-- ============================================================
CREATE TABLE villages (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  district    TEXT,
  lat         NUMERIC(10,7),
  lng         NUMERIC(10,7),
  facility_id UUID REFERENCES facilities(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PROFILES (extends auth.users)
-- ============================================================
CREATE TABLE profiles (
  id          UUID PRIMARY KEY, -- matches auth.users.id
  full_name   TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('asha','anm','mo')),
  language    TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','hi','mr','kn','ta')),
  phone       TEXT,
  facility_id UUID REFERENCES facilities(id),
  village_id  UUID REFERENCES villages(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ASHAS (extended ASHA profile)
-- ============================================================
CREATE TABLE ashas (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id  UUID UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  full_name   TEXT NOT NULL,
  language    TEXT NOT NULL DEFAULT 'hi' CHECK (language IN ('en','hi','mr','kn','ta')),
  village_id  UUID REFERENCES villages(id),
  facility_id UUID REFERENCES facilities(id),
  phone       TEXT,
  anm_id      UUID REFERENCES profiles(id), -- supervising ANM
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- BENEFICIARIES
-- ============================================================
CREATE TABLE beneficiaries (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name       TEXT NOT NULL,
  age             INTEGER,
  village_id      UUID REFERENCES villages(id),
  asha_id         UUID REFERENCES ashas(id),
  phone           TEXT,
  lmp             DATE, -- last menstrual period
  expected_dob    DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- VISITS
-- ============================================================
CREATE TABLE visits (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id       UUID UNIQUE NOT NULL, -- client-generated for idempotency
  beneficiary_id  UUID REFERENCES beneficiaries(id),
  asha_id         UUID REFERENCES ashas(id),
  visit_date      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Raw input
  raw_transcript  TEXT,
  language        TEXT NOT NULL DEFAULT 'hi' CHECK (language IN ('en','hi','mr','kn','ta')),
  audio_path      TEXT,

  -- Extracted & structured data
  structured      JSONB NOT NULL DEFAULT '{}',
  -- Example: { "bp_systolic": 135, "bp_diastolic": 88, "hemoglobin": 8.2,
  --            "gestation_months": 7, "symptoms": [], "weight": null }
  field_confidence JSONB NOT NULL DEFAULT '{}',
  -- Example: { "bp_systolic": 0.95, "hemoglobin": 0.88 }
  corrections     JSONB,
  -- Corrections made by ASHA during read-back: { "bp_systolic": { "original": 130, "corrected": 135 } }
  confirmed_at    TIMESTAMPTZ, -- set when ASHA confirms read-back; null = not yet confirmed

  -- Risk assessment (computed deterministically, never by LLM)
  risk_level      TEXT CHECK (risk_level IN ('Normal','Refer','Urgent')),
  risk_reasons    JSONB NOT NULL DEFAULT '[]',
  -- Example: ["BP_ELEVATED","HB_LOW"]
  rule_version    TEXT NOT NULL DEFAULT '1.0',

  -- Sync
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  synced_at       TIMESTAMPTZ
);

-- ============================================================
-- ALERTS
-- ============================================================
CREATE TABLE alerts (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id         UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  level            TEXT NOT NULL CHECK (level IN ('Refer','Urgent')),
  status           TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','acknowledged','referred','closed')),
  acknowledged_by  UUID REFERENCES profiles(id),
  acknowledged_at  TIMESTAMPTZ,
  escalate_at      TIMESTAMPTZ, -- if not acknowledged by this time, escalate
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- AUDIT LOG
-- ============================================================
CREATE TABLE audit_log (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES profiles(id),
  action      TEXT NOT NULL,
  table_name  TEXT NOT NULL,
  record_id   UUID,
  old_data    JSONB,
  new_data    JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_visits_beneficiary ON visits(beneficiary_id);
CREATE INDEX idx_visits_asha ON visits(asha_id);
CREATE INDEX idx_visits_visit_date ON visits(visit_date DESC);
CREATE INDEX idx_visits_risk_level ON visits(risk_level);
CREATE INDEX idx_alerts_visit ON alerts(visit_id);
CREATE INDEX idx_alerts_status ON alerts(status);
CREATE INDEX idx_alerts_escalate ON alerts(escalate_at) WHERE status = 'new';

-- ============================================================
-- ROW LEVEL SECURITY SKETCHES
-- ============================================================
-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ashas ENABLE ROW LEVEL SECURITY;
ALTER TABLE beneficiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- ASHAs can only see their own data
-- (Actual policies would use auth.uid() — sketched here for structure)
-- CREATE POLICY "ashas_own_visits" ON visits FOR ALL
--   USING (asha_id = (SELECT id FROM ashas WHERE profile_id = auth.uid()));

-- ANMs can see all visits in their facility
-- CREATE POLICY "anm_facility_visits" ON visits FOR SELECT
--   USING (asha_id IN (SELECT id FROM ashas WHERE facility_id =
--     (SELECT facility_id FROM profiles WHERE id = auth.uid())));

-- ============================================================
-- REAL-TIME (enable publication for Supabase Realtime)
-- ============================================================
-- ALTER PUBLICATION supabase_realtime ADD TABLE alerts;
-- ALTER PUBLICATION supabase_realtime ADD TABLE visits;

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_beneficiaries_updated_at
  BEFORE UPDATE ON beneficiaries FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_alerts_updated_at
  BEFORE UPDATE ON alerts FOR EACH ROW EXECUTE FUNCTION update_updated_at();
