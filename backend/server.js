require("dotenv").config();
const express  = require("express");
const cors     = require("cors");
const { Pool } = require("pg");
const jwt      = require("jsonwebtoken");
const bcrypt   = require("bcryptjs");
const crypto   = require("crypto");
const path     = require("path");
const fs       = require("fs");
const multer   = require("multer");

/* ---- Env ---- */
const {
  PORT      = 3027,
  DB_HOST   = "localhost",
  DB_PORT   = 5432,
  DB_USER   = "postgres",
  DB_PASSWORD,
  DB_DATABASE = "myapp_health",
  JWT_SECRET  = "supersecret_change_me",
  CORS_ORIGIN = "*",
} = process.env;

/* ---- App ---- */
const app = express();
app.use(cors({ origin: CORS_ORIGIN === "*" ? true : CORS_ORIGIN }));
app.use(express.json());

/* ---- Avatar Upload ---- */
const AVATAR_DIR = path.join(__dirname, "uploads", "avatars");
if (!fs.existsSync(AVATAR_DIR)) fs.mkdirSync(AVATAR_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, AVATAR_DIR),
  filename:    (req, file, cb) => {
    const ext  = path.extname(file.originalname || "").toLowerCase();
    const safe = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, safe);
  },
});
const uploadAvatarMw = multer({
  storage,
  limits:     { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [".png", ".jpg", ".jpeg", ".webp", ".gif"];
    const ok = allowed.includes(path.extname(file.originalname || "").toLowerCase());
    cb(ok ? null : new Error("Invalid file type"), ok);
  },
});

/* ---- DB Pool ---- */
let pool;

async function ensureDatabase() {
  /* สร้าง database ถ้ายังไม่มี — เชื่อมผ่าน 'postgres' ก่อน */
  const admin = new Pool({
    host: DB_HOST, port: Number(DB_PORT),
    user: DB_USER, password: DB_PASSWORD,
    database: "postgres",
  });
  try {
    const { rows } = await admin.query(
      "SELECT 1 FROM pg_database WHERE datname = $1", [DB_DATABASE]
    );
    if (rows.length === 0) {
      await admin.query(`CREATE DATABASE "${DB_DATABASE}"`);
      console.log(`✅ Created database: ${DB_DATABASE}`);
    }
  } finally {
    await admin.end();
  }
}

async function initTables() {
  /* users */
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            SERIAL PRIMARY KEY,
      email         VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      display_name  VARCHAR(100),
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      updated_at    TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  /* user_profiles */
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_profiles (
      id               SERIAL PRIMARY KEY,
      user_id          INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      app_key          VARCHAR(50) NOT NULL DEFAULT 'default',
      name             VARCHAR(100),
      gender           TEXT CHECK (gender IN ('male','female','other')),
      birthdate        DATE,
      height_cm        NUMERIC(5,2),
      weight_now_kg    NUMERIC(5,2),
      weight_target_kg NUMERIC(5,2),
      goal             TEXT CHECK (goal IN ('lose_weight','build_muscle','fit_firm','healthy')),
      fitness_level    TEXT CHECK (fitness_level IN ('beginner','intermediate','advanced')),
      frequency        TEXT CHECK (frequency IN ('2-3','4-5','daily')),
      gears            VARCHAR(120),
      focus_zones      TEXT,
      time_pref        VARCHAR(50),
      medical_notes    VARCHAR(255),
      avatar_url       VARCHAR(255),
      bio              VARCHAR(200),
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      updated_at       TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (user_id, app_key)
    )
  `);

  /* user_plans */
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_plans (
      id                SERIAL PRIMARY KEY,
      user_id           INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      app_key           VARCHAR(50)  NOT NULL DEFAULT 'default',
      name              VARCHAR(120) NOT NULL DEFAULT 'Personalized Plan',
      week_count        INT NOT NULL DEFAULT 4,
      plan_json         JSONB NOT NULL,
      version           INT NOT NULL DEFAULT 1,
      profile_hash      VARCHAR(40),
      current_day_index INT NOT NULL DEFAULT 0,
      created_at        TIMESTAMPTZ DEFAULT NOW(),
      updated_at        TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (user_id, app_key)
    )
  `);

  /* exercises */
  await pool.query(`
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
    )
  `);

  /* workout_sessions */
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workout_sessions (
      id           SERIAL PRIMARY KEY,
      user_id      INT NOT NULL REFERENCES users(id)      ON DELETE CASCADE,
      plan_id      INT NOT NULL REFERENCES user_plans(id) ON DELETE CASCADE,
      day_index    INT NOT NULL,
      completed_at TIMESTAMPTZ,
      duration_sec INT,
      volume_json  JSONB,
      created_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  /* workout_feedback */
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workout_feedback (
      id          SERIAL PRIMARY KEY,
      session_id  INT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
      user_id     INT NOT NULL,
      difficulty  TEXT NOT NULL CHECK (difficulty IN ('easy','ok','hard')),
      notes       VARCHAR(255),
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  /* Indexes */
  const idxs = [
    "CREATE INDEX IF NOT EXISTS idx_ws_user_day     ON workout_sessions(user_id, day_index)",
    "CREATE INDEX IF NOT EXISTS idx_ws_user_created ON workout_sessions(user_id, created_at)",
    "CREATE INDEX IF NOT EXISTS idx_wf_user         ON workout_feedback(user_id)",
    "CREATE INDEX IF NOT EXISTS idx_wf_user_created ON workout_feedback(user_id, created_at)",
    "CREATE INDEX IF NOT EXISTS idx_ex_equipment    ON exercises(equipment)",
    "CREATE INDEX IF NOT EXISTS idx_ex_zone         ON exercises(focus_zone)",
    "CREATE INDEX IF NOT EXISTS idx_ex_diff         ON exercises(difficulty)",
    "CREATE INDEX IF NOT EXISTS idx_ex_move         ON exercises(movement_type)",
  ];
  for (const sql of idxs) await pool.query(sql);

  /* Seed exercises (once) */
  const { rows: [{ cnt }] } = await pool.query("SELECT COUNT(*) AS cnt FROM exercises");
  if (Number(cnt) === 0) {
    await seedExercises();
    console.log("✅ Seeded exercises library");
  }
}

async function seedExercises() {
  // [name, equipment, focus_zone, difficulty, movement_type, unilateral, energy_system, sets, reps, timeSec, restSec]
  const rows = [
    // ---- bodyweight ----
    ["Push-up",           "none","chest",    "beginner",    "compound", false,"hypertrophy",3,12,null,60],
    ["Incline Push-up",   "none","chest",    "beginner",    "compound", false,"hypertrophy",3,10,null,60],
    ["Diamond Push-up",   "none","arms",     "intermediate","compound", false,"hypertrophy",3,10,null,75],
    ["Squat",             "none","legs",     "beginner",    "compound", false,"hypertrophy",3,15,null,60],
    ["Reverse Lunge",     "none","legs",     "beginner",    "compound", true, "hypertrophy",3,12,null,60],
    ["Glute Bridge",      "none","glutes",   "beginner",    "compound", false,"hypertrophy",3,15,null,60],
    ["Hip Thrust (BW)",   "none","glutes",   "intermediate","compound", false,"hypertrophy",4,12,null,75],
    ["Plank",             "none","core",     "beginner",    "isolation",false,"endurance",  3,null,30,45],
    ["Side Plank",        "none","core",     "beginner",    "isolation",true, "endurance",  3,null,25,45],
    ["Mountain Climber",  "none","fullbody", "beginner",    "cardio",   false,"hiit",       3,null,30,45],
    ["Burpee (Low Impact)","none","fullbody","intermediate","cardio",   false,"hiit",       3,null,20,60],
    ["Superman Hold",     "none","back",     "beginner",    "isolation",false,"endurance",  3,null,25,45],
    // ---- dumbbell / band ----
    ["Goblet Squat",          "dumbbell","legs",     "beginner",    "compound", false,"hypertrophy",3,12,null,75],
    ["DB Romanian Deadlift",  "dumbbell","glutes",   "intermediate","compound", false,"hypertrophy",4,10,null,90],
    ["DB Bench Press",        "dumbbell","chest",    "intermediate","compound", false,"hypertrophy",4,8, null,90],
    ["DB Shoulder Press",     "dumbbell","shoulders","intermediate","compound", false,"hypertrophy",4,8, null,90],
    ["DB Row",                "dumbbell","back",     "beginner",    "compound", false,"hypertrophy",3,12,null,75],
    ["DB Biceps Curl",        "dumbbell","arms",     "beginner",    "isolation",false,"hypertrophy",3,12,null,60],
    ["DB Triceps Extension",  "dumbbell","arms",     "beginner",    "isolation",false,"hypertrophy",3,12,null,60],
    ["DB Lateral Raise",      "dumbbell","shoulders","intermediate","isolation",false,"hypertrophy",3,12,null,60],
    ["Band Pulldown (Door)",  "band",    "back",     "beginner",    "compound", false,"hypertrophy",3,12,null,60],
    ["Band Row",              "band",    "back",     "beginner",    "compound", false,"hypertrophy",3,15,null,60],
    ["Band Face Pull",        "band",    "shoulders","intermediate","isolation",false,"hypertrophy",3,12,null,60],
    // ---- full gym ----
    ["Back Squat",              "full_gym","legs",     "advanced",    "compound", false,"strength",   5,5, null,120],
    ["Leg Press",               "full_gym","legs",     "intermediate","compound", false,"hypertrophy",4,10,null,90],
    ["Romanian Deadlift (BB)",  "full_gym","glutes",   "intermediate","compound", false,"hypertrophy",4,8, null,120],
    ["Bench Press",             "full_gym","chest",    "intermediate","compound", false,"strength",   5,5, null,120],
    ["Incline DB Press",        "full_gym","chest",    "intermediate","compound", false,"hypertrophy",4,8, null,90],
    ["Lat Pulldown",            "full_gym","back",     "beginner",    "compound", false,"hypertrophy",3,12,null,75],
    ["Seated Cable Row",        "full_gym","back",     "intermediate","compound", false,"hypertrophy",4,10,null,90],
    ["Overhead Press (BB)",     "full_gym","shoulders","advanced",    "compound", false,"strength",   5,5, null,120],
    ["Cable Lateral Raise",     "full_gym","shoulders","intermediate","isolation",false,"hypertrophy",3,15,null,60],
    ["Cable Triceps Pushdown",  "full_gym","arms",     "beginner",    "isolation",false,"hypertrophy",3,12,null,60],
    ["Cable Biceps Curl",       "full_gym","arms",     "beginner",    "isolation",false,"hypertrophy",3,12,null,60],
    ["Hanging Knee Raise",      "full_gym","core",     "intermediate","isolation",false,"endurance",  3,12,null,60],
    ["Hip Thrust (BB)",         "full_gym","glutes",   "intermediate","compound", false,"hypertrophy",4,10,null,90],
    ["Walking Lunge (DB)",      "full_gym","legs",     "intermediate","compound", true, "hypertrophy",3,12,null,75],
    ["Leg Curl (Machine)",      "full_gym","legs",     "beginner",    "isolation",false,"hypertrophy",3,12,null,60],
    ["Leg Extension (Machine)", "full_gym","legs",     "beginner",    "isolation",false,"hypertrophy",3,12,null,60],
    // ---- cardio/HIIT ----
    ["Bike Sprint (HIIT)",      "full_gym","fullbody","intermediate","cardio",false,"hiit",6,null,20,60],
    ["Treadmill Interval (HIIT)","full_gym","fullbody","intermediate","cardio",false,"hiit",6,null,30,60],
  ];

  for (const [name,equipment,focus_zone,difficulty,movement_type,unilateral,energy_system,default_sets,default_reps,default_time_sec,default_rest_sec] of rows) {
    await pool.query(
      `INSERT INTO exercises
         (name,equipment,focus_zone,difficulty,movement_type,unilateral,energy_system,
          default_sets,default_reps,default_time_sec,default_rest_sec)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT DO NOTHING`,
      [name,equipment,focus_zone,difficulty,movement_type,unilateral,energy_system,
       default_sets,default_reps,default_time_sec,default_rest_sec]
    );
  }
}

/* ---- Helpers ---- */
function tryParseJSON(s) { try { return JSON.parse(s); } catch { return null; } }

function parsePlanJson(x) {
  if (x == null) return null;
  if (typeof x === "object" && !Buffer.isBuffer(x)) return x; // JSONB already parsed
  if (typeof x === "string") { try { return JSON.parse(x); } catch { return x; } }
  if (Buffer.isBuffer(x)) { const s = x.toString("utf8"); try { return JSON.parse(s); } catch { return s; } }
  return x;
}

function profileSignature(p) {
  const key = {
    gender: p.gender||null, birthdate: p.birthdate||null,
    height_cm: p.height_cm||null, weight_now_kg: p.weight_now_kg||null,
    weight_target_kg: p.weight_target_kg||null, goal: p.goal||null,
    fitness_level: p.fitness_level||null, frequency: p.frequency||null,
    gears: p.gears||null,
    focus_zones: Array.isArray(p.focus_zones) ? p.focus_zones : tryParseJSON(p.focus_zones||"[]"),
    time_pref: p.time_pref||null, medical_notes: p.medical_notes||null,
  };
  return crypto.createHash("sha1").update(JSON.stringify(key)).digest("hex");
}

function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
}

function requireAuth(req, _res, next) {
  const h = req.headers.authorization || "";
  const t = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!t) return next({ status: 401, message: "missing_token" });
  try { req.user = jwt.verify(t, JWT_SECRET); next(); }
  catch { next({ status: 401, message: "invalid_token" }); }
}

function gearFilters(gearsStr = "") {
  const g = (gearsStr || "").split(",").map(s => s.trim()).filter(Boolean);
  if (g.includes("full_gym")) return ["full_gym","dumbbell","band","none"];
  if (g.some(x => x === "dumbbell" || x === "band")) return ["dumbbell","band","none"];
  return ["none"];
}
function daysPerWeek(freq) {
  if (freq === "4-5") return 5;
  if (freq === "daily") return 6;
  return 3;
}
function volumePreset(level, goal) {
  const L = { beginner:1, intermediate:2, advanced:3 }[level] || 1;
  if (goal === "lose_weight") return { sets:3+(L-1), reps:12+(L-1)*3, restSec:45, exercisesPerDay:6 };
  if (goal === "build_muscle") return { sets:4+(L-1), reps:8+(L-1)*2, restSec:75, exercisesPerDay:6 };
  return { sets:3, reps:10, restSec:60, exercisesPerDay:5 };
}
function difficultyFilter(level) {
  if (level === "advanced") return ["beginner","intermediate","advanced"];
  if (level === "intermediate") return ["beginner","intermediate"];
  return ["beginner"];
}

async function getUserProfile(userId, app_key = "default") {
  const { rows: [p] } = await pool.query(
    "SELECT * FROM user_profiles WHERE user_id=$1 AND app_key=$2",
    [userId, app_key]
  );
  if (!p) return null;
  const z = typeof p.focus_zones === "string" ? tryParseJSON(p.focus_zones) : p.focus_zones;
  p.focus_zones = Array.isArray(z) ? z : [];
  return p;
}

async function pickExercisesFromDB(profile) {
  const eq    = gearFilters(profile.gears || "");
  const zones = (Array.isArray(profile.focus_zones) && profile.focus_zones.length)
    ? [...profile.focus_zones, "fullbody"]
    : ["fullbody","chest","back","legs","shoulders","arms","core","glutes"];
  const diffs = difficultyFilter(profile.fitness_level);

  const { rows } = await pool.query(
    `SELECT * FROM exercises
     WHERE equipment  = ANY($1::text[])
       AND focus_zone = ANY($2::text[])
       AND difficulty = ANY($3::text[])`,
    [eq, zones, diffs]
  );
  return rows;
}

async function buildPersonalPlanFromLibrary(profile) {
  const vol  = volumePreset(profile.fitness_level, profile.goal);
  const dpw  = daysPerWeek(profile.frequency);
  const weeks = 4;

  const all = await pickExercisesFromDB(profile);
  function pickN(n) { return [...all].sort(() => Math.random() - 0.5).slice(0, n); }

  const days = [];
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < dpw; d++) {
      const chosen = pickN(vol.exercisesPerDay);
      days.push({
        title: `Week ${w+1} – Day ${d+1}`,
        items: chosen.map(ex => ({
          name:     ex.name,
          sets:     ex.default_sets ?? vol.sets,
          reps:     ex.default_reps ?? vol.reps,
          timeSec:  ex.default_time_sec ?? null,
          restSec:  ex.default_rest_sec ?? vol.restSec,
          equipment: ex.equipment,
          zone:     ex.focus_zone,
        })),
      });
    }
  }
  return { schedule: { weeks, daysPerWeek: dpw }, days };
}

async function upsertPlanForUser(userId, app_key, planObj, profileRow) {
  const sig      = profileSignature(profileRow);
  const weekCount = planObj?.schedule?.weeks || 4;
  await pool.query(
    `INSERT INTO user_plans (user_id, app_key, name, week_count, plan_json, version, profile_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, app_key) DO UPDATE SET
       name         = EXCLUDED.name,
       week_count   = EXCLUDED.week_count,
       plan_json    = EXCLUDED.plan_json,
       profile_hash = EXCLUDED.profile_hash,
       version      = user_plans.version + 1,
       updated_at   = NOW()`,
    [userId, app_key, "Personalized Plan", weekCount, JSON.stringify(planObj), 1, sig]
  );
}

/* ============================================================
   ROUTES
============================================================ */

/* Static uploads */
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* Health check */
app.get("/api/ping", (_req, res) => res.json({ pong: true }));

/* ---------- Auth ---------- */
app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { email, password, displayName } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "missing_fields" });

    const hash = await bcrypt.hash(password, 10);
    const { rows: [r] } = await pool.query(
      "INSERT INTO users (email,password_hash,display_name) VALUES ($1,$2,$3) RETURNING id",
      [email, hash, displayName || null]
    );
    res.json({ token: signToken({ id: r.id, email }) });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "email_already_exists" });
    next(e);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const { rows: [u] } = await pool.query("SELECT * FROM users WHERE email=$1", [email]);
    if (!u) return res.status(401).json({ error: "invalid_credentials" });
    const ok = await bcrypt.compare(password, u.password_hash);
    if (!ok) return res.status(401).json({ error: "invalid_credentials" });
    res.json({ token: signToken(u) });
  } catch (e) { next(e); }
});

/* ---------- Profile ---------- */
app.get("/api/profile", requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT up.name, up.gender, up.birthdate, up.height_cm, up.weight_now_kg, up.weight_target_kg,
              up.goal, up.fitness_level, up.frequency, up.gears, up.focus_zones, up.time_pref,
              up.medical_notes, up.avatar_url, up.bio,
              u.display_name, u.email
       FROM user_profiles up
       JOIN users u ON u.id = up.user_id
       WHERE up.user_id=$1 AND up.app_key='default' LIMIT 1`,
      [req.user.id]
    );
    res.json(rows[0] || {});
  } catch (e) { next(e); }
});

app.get("/api/profile/me", requireAuth, async (req, res, next) => {
  try {
    const p = await getUserProfile(req.user.id);
    if (!p) return res.status(404).json({ error: "not_found" });

    const { rows: [u] } = await pool.query(
      "SELECT display_name, email FROM users WHERE id=$1", [req.user.id]
    );
    const fromEmail = (u?.email || "").split("@")[0] || null;
    const displayName =
      (p?.name && String(p.name).trim()) ||
      (u?.display_name && String(u.display_name).trim()) ||
      fromEmail;

    res.json({ ...p, displayName, email: u?.email ?? null });
  } catch (e) { next(e); }
});

app.post("/api/profile", requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const focus_zones = Array.isArray(body.focusZones)
      ? JSON.stringify(body.focusZones)
      : Array.isArray(body.focus_zones) ? JSON.stringify(body.focus_zones) : null;

    await pool.query(
      `INSERT INTO user_profiles
         (user_id, app_key, name, gender, birthdate, height_cm, weight_now_kg, weight_target_kg,
          goal, fitness_level, frequency, gears, focus_zones, time_pref, medical_notes, avatar_url, bio)
       VALUES ($1,'default',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (user_id, app_key) DO UPDATE SET
         name=EXCLUDED.name, gender=EXCLUDED.gender, birthdate=EXCLUDED.birthdate,
         height_cm=EXCLUDED.height_cm, weight_now_kg=EXCLUDED.weight_now_kg,
         weight_target_kg=EXCLUDED.weight_target_kg, goal=EXCLUDED.goal,
         fitness_level=EXCLUDED.fitness_level, frequency=EXCLUDED.frequency,
         gears=EXCLUDED.gears, focus_zones=EXCLUDED.focus_zones,
         time_pref=EXCLUDED.time_pref, medical_notes=EXCLUDED.medical_notes,
         avatar_url=EXCLUDED.avatar_url, bio=EXCLUDED.bio, updated_at=NOW()`,
      [
        req.user.id,
        body.name||null, body.gender||null, body.birthdate||null,
        body.heightCm ?? body.height_cm ?? null,
        body.weightNowKg ?? body.weight_now_kg ?? null,
        body.targetWeightKg ?? body.weight_target_kg ?? null,
        body.goal||null,
        body.fitnessLevel ?? body.fitness_level ?? null,
        body.frequency||null,
        body.equipment ?? body.gears ?? null,
        focus_zones,
        body.timePref ?? body.time_pref ?? null,
        body.medicalNotes ?? body.medical_notes ?? null,
        body.avatar_url ?? null,
        body.bio ?? null,
      ]
    );

    // Auto (re)generate plan ถ้า profile เปลี่ยน
    const p   = await getUserProfile(req.user.id);
    const sig = profileSignature(p);
    const { rows: [plan] } = await pool.query(
      "SELECT id, profile_hash FROM user_plans WHERE user_id=$1 AND app_key='default'",
      [req.user.id]
    );
    let regenerated = false;
    if (!plan || plan.profile_hash !== sig) {
      const planObj = await buildPersonalPlanFromLibrary(p);
      await upsertPlanForUser(req.user.id, "default", planObj, p);
      regenerated = true;
    }
    const { rows: [v] } = await pool.query(
      "SELECT version FROM user_plans WHERE user_id=$1 AND app_key='default'", [req.user.id]
    );
    res.json({ ok: true, regenerated, planVersion: v?.version ?? 1 });
  } catch (e) { next(e); }
});

app.post("/api/profile/upsert", requireAuth, async (req, res, next) => {
  try {
    const { bio, display_name, displayName } = req.body || {};
    const dn = typeof displayName === "string" ? displayName : display_name;
    if (typeof bio === "string") {
      await pool.query(
        "UPDATE user_profiles SET bio=$1, updated_at=NOW() WHERE user_id=$2 AND app_key='default'",
        [bio.slice(0, 200), req.user.id]
      );
    }
    if (typeof dn === "string") {
      await pool.query(
        "UPDATE users SET display_name=$1, updated_at=NOW() WHERE id=$2",
        [dn.slice(0, 100), req.user.id]
      );
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

app.post("/api/profile/avatar", requireAuth, uploadAvatarMw.single("avatar"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: "no_file" });
    const publicUrl = `/uploads/avatars/${req.file.filename}`;
    await pool.query(
      `INSERT INTO user_profiles (user_id, app_key, avatar_url)
       VALUES ($1,'default',$2)
       ON CONFLICT (user_id, app_key) DO UPDATE SET avatar_url=$2, updated_at=NOW()`,
      [req.user.id, publicUrl]
    );
    res.json({ ok: true, avatarUrl: publicUrl });
  } catch (e) { next(e); }
});

/* ---------- Social (stub) ---------- */
app.get("/api/social/stats/me", requireAuth, async (_req, res) => {
  res.json({ followers: 0, following: 0, likes: 0 });
});

/* ---------- Plan ---------- */
app.get("/api/plan", requireAuth, async (req, res, next) => {
  try {
    const { rows: [plan] } = await pool.query(
      "SELECT id, name, week_count, plan_json, version FROM user_plans WHERE user_id=$1 AND app_key='default'",
      [req.user.id]
    );
    if (!plan) return res.status(404).json({ error: "not_found" });
    const pj = parsePlanJson(plan.plan_json);
    res.json({ id: plan.id, name: plan.name, weekCount: plan.week_count, version: plan.version, plan: pj });
  } catch (e) { next(e); }
});

app.get("/api/plan/progress", requireAuth, async (req, res, next) => {
  try {
    const { rows: [row] } = await pool.query(
      `SELECT id, plan_json, current_day_index
       FROM user_plans WHERE user_id=$1 AND app_key='default' ORDER BY id DESC LIMIT 1`,
      [req.user.id]
    );
    if (!row) return res.status(404).json({ error: "not_found" });
    const plan = parsePlanJson(row.plan_json);
    const totalDays = Array.isArray(plan?.days) ? plan.days.length : 0;
    res.json({ planId: row.id, currentDayIndex: Number(row.current_day_index || 0), totalDays });
  } catch (e) { next(e); }
});

app.post("/api/plan/set-day", requireAuth, async (req, res, next) => {
  try {
    const { dayIndex } = req.body || {};
    const { rows: [row] } = await pool.query(
      "SELECT id, plan_json FROM user_plans WHERE user_id=$1 AND app_key='default' LIMIT 1",
      [req.user.id]
    );
    if (!row) return res.status(404).json({ error: "not_found" });
    const plan      = parsePlanJson(row.plan_json);
    const totalDays = Array.isArray(plan?.days) ? plan.days.length : 0;
    if (isNaN(Number(dayIndex)) || dayIndex < 0 || dayIndex >= totalDays) {
      return res.status(400).json({ error: "invalid_day_index" });
    }
    await pool.query(
      "UPDATE user_plans SET current_day_index=$1, updated_at=NOW() WHERE id=$2",
      [dayIndex, row.id]
    );
    res.json({ ok: true, currentDayIndex: dayIndex, totalDays });
  } catch (e) { next(e); }
});

app.post("/api/plan/generate", requireAuth, async (req, res, next) => {
  try {
    const p = await getUserProfile(req.user.id);
    if (!p) return res.status(400).json({ error: "no_profile" });
    const planObj = await buildPersonalPlanFromLibrary(p);
    await upsertPlanForUser(req.user.id, "default", planObj, p);
    const { rows: [plan] } = await pool.query(
      "SELECT id, plan_json, version FROM user_plans WHERE user_id=$1 AND app_key='default'",
      [req.user.id]
    );
    res.json({ id: plan.id, version: plan.version, plan: parsePlanJson(plan.plan_json) });
  } catch (e) { next(e); }
});

/* ---------- Analytics ---------- */
app.get("/api/analytics", requireAuth, async (req, res, next) => {
  try {
    const { rows: [data] } = await pool.query(
      `SELECT
         COUNT(*)            AS total_sessions,
         SUM(s.duration_sec) AS total_duration,
         AVG(CASE
           WHEN f.difficulty='easy' THEN 1
           WHEN f.difficulty='ok'   THEN 2
           WHEN f.difficulty='hard' THEN 3
           ELSE NULL END)    AS avg_difficulty
       FROM workout_sessions s
       LEFT JOIN workout_feedback f ON f.session_id = s.id
       WHERE s.user_id = $1`,
      [req.user.id]
    );
    res.json(data || {});
  } catch (e) { next(e); }
});

/* ---------- Workout ---------- */
app.post("/api/workout/complete", requireAuth, async (req, res, next) => {
  try {
    let { planId, dayIndex, durationSec, volumeJson } = req.body || {};
    const dayIdxNum = Number(dayIndex);
    if (!Number.isFinite(dayIdxNum)) return res.status(400).json({ error: "invalid_day_index" });

    if (!planId) {
      const { rows: [p] } = await pool.query(
        "SELECT id FROM user_plans WHERE user_id=$1 AND app_key='default' ORDER BY id DESC LIMIT 1",
        [req.user.id]
      );
      if (!p) return res.status(404).json({ error: "no_plan_for_user" });
      planId = p.id;
    }

    const { rows: [planRow] } = await pool.query(
      "SELECT plan_json FROM user_plans WHERE id=$1 AND user_id=$2 LIMIT 1",
      [planId, req.user.id]
    );
    if (!planRow) return res.status(404).json({ error: "plan_not_found" });

    let totalDays = 0;
    try {
      const planObj = parsePlanJson(planRow.plan_json);
      const days    = Array.isArray(planObj?.days) ? planObj.days : [];
      const dpw     = Number(planObj?.schedule?.daysPerWeek) || 0;
      totalDays = Math.max(0, dpw > 0 ? dpw : days.length);
    } catch { totalDays = 0; }
    if (!Number.isFinite(totalDays) || totalDays <= 0) totalDays = Math.max(1, dayIdxNum + 1);

    const { rows: [ins] } = await pool.query(
      `INSERT INTO workout_sessions (user_id, plan_id, day_index, duration_sec, volume_json)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [req.user.id, planId, dayIdxNum,
       durationSec != null ? Number(durationSec) : null,
       volumeJson  ? JSON.stringify(volumeJson) : null]
    );

    const nextDayIndex = totalDays > 0 ? (dayIdxNum + 1) % totalDays : dayIdxNum;
    res.json({ ok: true, sessionId: ins.id, nextDayIndex, totalDays, hasNext: totalDays > 0 });
  } catch (e) { next(e); }
});

app.post("/api/workout/feedback", requireAuth, async (req, res, next) => {
  try {
    const { sessionId, difficulty, notes } = req.body || {};
    await pool.query(
      "INSERT INTO workout_feedback (session_id,user_id,difficulty,notes) VALUES ($1,$2,$3,$4)",
      [sessionId, req.user.id, difficulty, notes || null]
    );

    const { rows } = await pool.query(
      "SELECT difficulty FROM workout_feedback WHERE user_id=$1 ORDER BY id DESC LIMIT 3",
      [req.user.id]
    );
    const map   = { easy: 1, ok: 0, hard: -1 };
    const score = rows.length ? rows.reduce((s, r) => s + map[r.difficulty], 0) / rows.length : 0;

    const { rows: [plan] } = await pool.query(
      "SELECT id, plan_json, version FROM user_plans WHERE user_id=$1 AND app_key='default'",
      [req.user.id]
    );
    if (!plan) return res.json({ ok: true, adjusted: false, score });

    const adj = score >= 0.5 ? +1 : score <= -0.5 ? -1 : 0;
    if (adj === 0) return res.json({ ok: true, adjusted: false, score, newVersion: plan.version });

    const pj = parsePlanJson(plan.plan_json);
    if (pj && Array.isArray(pj.days)) {
      pj.days = pj.days.map(day => ({
        ...day,
        items: (day.items || []).map(ex => ({
          ...ex,
          sets:    Math.max(1,  (ex.sets   || 3)  + (adj > 0 ? 0  : -1)),
          reps:    Math.max(5,  (ex.reps   || 10) + (adj > 0 ? 2  : -2)),
          restSec: Math.max(30, (ex.restSec|| 60) + (adj > 0 ? -10: +10)),
        })),
      }));
      await pool.query(
        "UPDATE user_plans SET plan_json=$1, version=version+1, updated_at=NOW() WHERE id=$2",
        [JSON.stringify(pj), plan.id]
      );
      return res.json({ ok: true, adjusted: true, score, newVersion: plan.version + 1 });
    }
    res.json({ ok: true, adjusted: false, score, newVersion: plan.version });
  } catch (e) { next(e); }
});

/* ---- Error Handler ---- */
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  console.error(`[Error ${status}]`, err.message);
  res.status(status).json({ error: err.message || "server_error" });
});

/* ---- Start ---- */
(async () => {
  try {
    await ensureDatabase();
    pool = new Pool({
      host:     DB_HOST,
      port:     Number(DB_PORT),
      user:     DB_USER,
      password: DB_PASSWORD,
      database: DB_DATABASE,
      max:      10,
    });
    pool.on("error", err => console.error("PG pool error:", err));
    await initTables();
    app.listen(PORT, () => console.log(`🚀 API listening on http://localhost:${PORT}`));
  } catch (err) {
    console.error("❌ Startup failed:", err.message);
    process.exit(1);
  }
})();
