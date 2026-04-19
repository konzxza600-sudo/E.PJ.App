// utils/api.ts
// Helper เรียก API + จัดการ Token + Normalize แผน
// - รองรับ token ทั้ง AsyncStorage (มือถือ) และ localStorage (เว็บ)
// - บังคับ Content-Type เฉพาะ JSON (ไม่ไปใส่ใน FormData)
// - แปลง {plan.days, schedule.daysPerWeek} → {workouts, schedule.workoutsPerWeek}

import AsyncStorage from "@react-native-async-storage/async-storage";

/** ตั้ง BASE URL จาก .env (ตัด / ท้าย) */
const BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || "http://nindam.sytes.net:3027").replace(/\/+$/, "");

/* ---------------- Token ---------------- */
async function getToken(): Promise<string | null> {
  // แอปมือถือ (AsyncStorage)
  try {
    const t = await AsyncStorage.getItem("token");
    if (t) return t;
  } catch {}
  // เว็บ (localStorage)
  try {
    if (typeof window !== "undefined") {
      const t = window.localStorage.getItem("token");
      if (t) return t;
    }
  } catch {}
  return null;
}


export async function setToken(token: string) {
  try { await AsyncStorage.setItem("token", token); } catch {}
  try { if (typeof window !== "undefined") window.localStorage.setItem("token", token); } catch {}
}
export async function clearToken() {
  try { await AsyncStorage.removeItem("token"); } catch {}
  try { if (typeof window !== "undefined") window.localStorage.removeItem("token"); } catch {}
}

/* ---------------- Core request wrapper ---------------- */
function safeJsonParse(text: string | null) {
  if (!text) return null;
  try { return JSON.parse(text); } catch { return text; }
}

type Jsonish = Record<string, any> | any[] | null;

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = { ...(init.headers as any) };

  // ใส่ Bearer ถ้ามี
  if (token) headers["Authorization"] = `Bearer ${token}`;

  // ใส่ Content-Type: application/json เฉพาะกรณีที่ body เป็น string (JSON.stringify มาแล้ว)
  // (ห้ามใส่ตอนส่ง FormData)
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (!isFormData && init.body && typeof init.body === "string") {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  const text = await res.text();
  const data = safeJsonParse(text);

  if (!res.ok) {
    const msg =
      (data && typeof data === "object" && "error" in (data as any) && (data as any).error) ||
      (data && typeof data === "object" && "message" in (data as any) && (data as any).message) ||
      `HTTP ${res.status}`;
    throw new Error(String(msg));
  }
  return data as T;
}

/* ---------------- Sugar helpers (JSON / UPLOAD) ---------------- */
export async function apiGet<T>(path: string): Promise<T> {
  return request<T>(path, { method: "GET" });
}
export async function apiJson<T>(path: string, method: "POST" | "PUT" | "PATCH", body: Jsonish): Promise<T> {
  return request<T>(path, { method, body: JSON.stringify(body ?? {}) });
}
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  // อย่าใส่ Content-Type เอง ให้ browser กำหนด boundary อัตโนมัติ
  return request<T>(path, { method: "POST", body: form });
}

/* ---------------- Auth ---------------- */
export async function login(email: string, password: string) {
  return request<{ token: string; user?: any; error?: string }>(`/api/auth/login`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}
export async function register(email: string, password: string, displayName?: string) {
  return request<{ token: string; user?: any; error?: string }>(`/api/auth/register`, {
    method: "POST",
    body: JSON.stringify({ email, password, displayName }),
  });
}

/* ---------------- Profile (อ่านโปรไฟล์ + อัปเดต bio/displayName + อัปโหลด avatar) ---------------- */
export async function getProfile() {
  return apiGet(`/api/profile/me`);
}

export async function updateProfileBioDisplayName(bio?: string, displayName?: string) {
  return apiJson(`/api/profile`, "PUT", { bio, displayName });
}

export async function uploadAvatar(uri: string, mimeType?: string, fileName?: string) {
  const name = fileName || uri.split("/").pop() || "avatar.jpg";
  const type = mimeType || (name.endsWith(".png") ? "image/png" : "image/jpeg");

  const form = new FormData();
  // @ts-ignore — React Native FormData file
  form.append("avatar", { uri, name, type });

  // backend คืน { ok, avatarUrl } (เช่น "/uploads/avatars/xxx.jpg")
  const res = await apiUpload<{ ok: boolean; avatarUrl: string }>(`/api/profile/avatar`, form);

  // เติม BASE ถ้าคืนมาเป็น path
  const full = res.avatarUrl?.startsWith("http") ? res.avatarUrl : `${BASE}${res.avatarUrl}`;
  return { ...res, avatarUrl: full };
}

/* ---------------- Onboarding / Profile upsert ---------------- */
function normalizeProfilePayload(p: any) {
  return {
    name: p.name,
    gender: p.gender,
    birthdate: p.birthdate,              // "YYYY-MM-DD"
    height_cm: p.heightCm,
    weight_kg: p.weightNowKg,
    target_weight_kg: p.targetWeightKg,
    goal: p.goal,                        // "lose_weight" | "build_muscle" | ...
    level: p.fitnessLevel,               // "beginner" | "intermediate" | "advanced"
    frequency: p.frequency,              // "2-3" | "4-5" | "daily"
    equipment: p.equipment,              // string เช่น "none" | "dumbbell"
    focus_zones: p.focusZones,           // string[]
    time_pref: p.timePref,               // "morning" | "evening"
    medical_notes: p.medicalNotes ?? null,
  };
}
export async function upsertProfile(input: any) {
  const body = normalizeProfilePayload(input);
  try {
    return await request(`/api/profile`, { method: "POST", body: JSON.stringify(body) });
  } catch (e: any) {
    if (/(exists|already|duplicate|409)/i.test(String(e?.message))) {
      return request(`/api/profile`, { method: "PUT", body: JSON.stringify(body) });
    }
    throw e;
  }
}

/* ---------------- Plan + Workout ---------------- */
type WorkoutItem = {
  name: string;
  equipment?: string | null;
  zone?: string | null;
  sets?: number | null;
  reps?: number | null;
  timeSec?: number | null;
  restSec?: number | null;
};
type WorkoutDay = { day?: number; title: string; time_pref?: string; intensity?: number; items: WorkoutItem[] };
export type Plan = {
  schedule: { weeks: number; workoutsPerWeek: number };
  workouts: WorkoutDay[];
  meta: any; // เก็บ id/version ของ server
};

// โครงที่ server ส่งมา (เดิม)
type RawPlanShape = {
  id: number;
  version: number;
  plan: { days: WorkoutDay[]; schedule: { weeks: number; daysPerWeek: number } };
};

function normalizeToPlan(raw: RawPlanShape): Plan {
  const days = raw?.plan?.days ?? [];
  const weeks = raw?.plan?.schedule?.weeks ?? 4;
  const dPerW = raw?.plan?.schedule?.daysPerWeek ?? (days.length || 3);

  return {
    workouts: days,
    schedule: { weeks, workoutsPerWeek: dPerW },
    meta: { id: raw?.id ?? null, version: raw?.version ?? null },
  };
}

// ให้ getPlan() คืน Plan ตรง ๆ เข้ากับ UI
export async function getPlan(): Promise<Plan> {
  const r = await request<RawPlanShape>(`/api/plan`, { method: "GET" });
  return normalizeToPlan(r);
}

// ให้ generatePlan() คืน { plan: Plan } (สำหรับหน้า/ฟังก์ชันที่คาดหวังโครงนี้)
export async function generatePlan(): Promise<{ plan: Plan }> {
  const r = await request<RawPlanShape>(`/api/plan/generate`, { method: "POST" });
  return { plan: normalizeToPlan(r) };
}

/** ถ้า get ไม่เจอ (not_found) ให้ generate ให้ทันที */
export async function ensurePlan(): Promise<Plan> {
  try {
    return await getPlan();
  } catch (e: any) {
    if (String(e?.message || "").includes("not_found")) {
      const g = await generatePlan();
      return g.plan;
    }
    throw e;
  }
}


/* ---------------- Health / Ping ---------------- */
export async function ping() {
  try { await request(`/api/ping`); return { ok: true }; } catch {}
  try { await request(`/api/health`); return { ok: true }; } catch {}
  await request(`/`); // สุดท้ายลอง root
  return { ok: true };
}

/* ---------------- Workout actions ---------------- */
export type Difficulty = "easy" | "ok" | "hard";

export async function getPlanProgress() {
  return request<{ planId: number; currentDayIndex: number; totalDays: number }>(
    `/api/plan/progress`,
    { method: "GET" }
  );
}

export async function setPlanDay(dayIndex: number) {
  return request<{ ok: boolean; currentDayIndex: number; totalDays: number }>(`/api/plan/set-day`, {
    method: "POST",
    body: JSON.stringify({ dayIndex }),
  });
}

export async function completeWorkout(planId: number | null, dayIndex: number, durationSec?: number, volumeJson?: any) {
  return request<{ ok: boolean; sessionId: number; nextDayIndex: number; totalDays: number }>(
    `/api/workout/complete`,
    { method: "POST", body: JSON.stringify({ planId, dayIndex, durationSec, volumeJson }) }
  );
}

export async function sendFeedback(sessionId: number, difficulty: Difficulty, notes?: string) {
  return request<{ ok: boolean; adjusted: boolean; score: number; newVersion: number }>(`/api/workout/feedback`, {
    method: "POST",
    body: JSON.stringify({ sessionId, difficulty, notes: notes ?? null }),
  });
}

