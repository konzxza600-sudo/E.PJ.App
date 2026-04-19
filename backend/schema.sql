-- ============================================================
--  MyApp Health – PostgreSQL Schema
--  รัน: psql -U postgres -d myapp_health -f schema.sql
-- ============================================================

-- สร้าง Database (รันแยกถ้ายังไม่มี)
-- CREATE DATABASE myapp_health;

-- ============================================================
--  1. users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name  VARCHAR(100),
  created_at    TIMESTAMPTZ  DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  DEFAULT NOW()
);

-- ============================================================
--  2. user_profiles
-- ============================================================
CREATE TABLE IF NOT EXISTS user_profiles (
  id               SERIAL PRIMARY KEY,
  user_id          INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_key          VARCHAR(50)  NOT NULL DEFAULT 'default',
  name             VARCHAR(100),
  gender           TEXT         CHECK (gender IN ('male','female','other')),
  birthdate        DATE,
  height_cm        NUMERIC(5,2),
  weight_now_kg    NUMERIC(5,2),
  weight_target_kg NUMERIC(5,2),
  goal             TEXT         CHECK (goal IN ('lose_weight','build_muscle','fit_firm','healthy')),
  fitness_level    TEXT         CHECK (fitness_level IN ('beginner','intermediate','advanced')),
  frequency        TEXT         CHECK (frequency IN ('2-3','4-5','daily')),
  gears            VARCHAR(120),
  focus_zones      TEXT,        -- JSON string เช่น '["chest","back"]'
  time_pref        VARCHAR(50),
  medical_notes    VARCHAR(255),
  avatar_url       VARCHAR(255),
  bio              VARCHAR(200),
  created_at       TIMESTAMPTZ  DEFAULT NOW(),
  updated_at       TIMESTAMPTZ  DEFAULT NOW(),
  UNIQUE (user_id, app_key)
);

-- ============================================================
--  3. user_plans
-- ============================================================
CREATE TABLE IF NOT EXISTS user_plans (
  id                SERIAL PRIMARY KEY,
  user_id           INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_key           VARCHAR(50)  NOT NULL DEFAULT 'default',
  name              VARCHAR(120) NOT NULL DEFAULT 'Personalized Plan',
  week_count        INT          NOT NULL DEFAULT 4,
  plan_json         JSONB        NOT NULL,
  version           INT          NOT NULL DEFAULT 1,
  profile_hash      VARCHAR(40),
  current_day_index INT          NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ  DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  DEFAULT NOW(),
  UNIQUE (user_id, app_key)
);

-- ============================================================
--  4. exercises  (คลังท่าออกกำลังกาย)
-- ============================================================
CREATE TABLE IF NOT EXISTS exercises (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(100) NOT NULL,
  description      TEXT,
  equipment        TEXT NOT NULL DEFAULT 'none'
                     CHECK (equipment IN ('none','dumbbell','band','full_gym')),
  focus_zone       TEXT NOT NULL DEFAULT 'fullbody'
                     CHECK (focus_zone IN ('chest','back','legs','shoulders','arms','core','glutes','fullbody')),
  difficulty       TEXT NOT NULL DEFAULT 'beginner'
                     CHECK (difficulty IN ('beginner','intermediate','advanced')),
  movement_type    TEXT NOT NULL DEFAULT 'compound'
                     CHECK (movement_type IN ('compound','isolation','cardio','mobility')),
  unilateral       BOOLEAN NOT NULL DEFAULT FALSE,
  energy_system    TEXT NOT NULL DEFAULT 'hypertrophy'
                     CHECK (energy_system IN ('strength','hypertrophy','endurance','hiit')),
  default_sets     INT NOT NULL DEFAULT 3,
  default_reps     INT,
  default_time_sec INT,
  default_rest_sec INT NOT NULL DEFAULT 60,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
--  5. workout_sessions
-- ============================================================
CREATE TABLE IF NOT EXISTS workout_sessions (
  id           SERIAL PRIMARY KEY,
  user_id      INT NOT NULL REFERENCES users(id)      ON DELETE CASCADE,
  plan_id      INT NOT NULL REFERENCES user_plans(id) ON DELETE CASCADE,
  day_index    INT NOT NULL,
  completed_at TIMESTAMPTZ,
  duration_sec INT,
  volume_json  JSONB,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
--  6. workout_feedback
-- ============================================================
CREATE TABLE IF NOT EXISTS workout_feedback (
  id          SERIAL PRIMARY KEY,
  session_id  INT  NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  user_id     INT  NOT NULL,
  difficulty  TEXT NOT NULL CHECK (difficulty IN ('easy','ok','hard')),
  notes       VARCHAR(255),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
--  Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_ws_user_day      ON workout_sessions(user_id, day_index);
CREATE INDEX IF NOT EXISTS idx_ws_user_created  ON workout_sessions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_wf_user          ON workout_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_wf_user_created  ON workout_feedback(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ex_equipment     ON exercises(equipment);
CREATE INDEX IF NOT EXISTS idx_ex_zone          ON exercises(focus_zone);
CREATE INDEX IF NOT EXISTS idx_ex_diff          ON exercises(difficulty);
CREATE INDEX IF NOT EXISTS idx_ex_move          ON exercises(movement_type);
