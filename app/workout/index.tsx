import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://nindam.sytes.net:3027';

type ExerciseItem = {
  name: string;
  sets?: number;
  reps?: number;
  timeSec?: number | null;
  restSec?: number | null;
  equipment?: string | null;
  zone?: string | null;
};

type PlanJson = {
  schedule: { weeks: number; daysPerWeek: number };
  days: { title: string; items: ExerciseItem[] }[];
};
type GetPlanRes = { id: number; version: number; plan: PlanJson };

// ✅ เพิ่มฟิลด์ nextDayIndex/totalDays เพื่อไปวันถัดไปอัตโนมัติ
type CompleteRes = { ok: boolean; sessionId: number; nextDayIndex: number; totalDays: number };

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await AsyncStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as any),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) {
    const msg = data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}


type Mode = 'manual' | 'work' | 'rest';
type Diff = 'easy' | 'ok' | 'hard';

export default function WorkoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ day?: string }>();

  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<GetPlanRes | null>(null);

  const [dayIndex, setDayIndex] = useState(0);
  const [exIdx, setExIdx] = useState(0);
  const [setCount, setSetCount] = useState(0);

  // ✅ state นี้ต้องอยู่ “ในคอมโพเนนต์”
  const [nextDayAfterComplete, setNextDayAfterComplete] = useState<number | null>(null);

  // timer states
  const [mode, setMode] = useState<Mode>('manual');
  const [remain, setRemain] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pausedRef = useRef(false);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  // callback หลังพัก
  const afterRestRef = useRef<(() => void) | null>(null);

  // feedback modal
  const [showFeedback, setShowFeedback] = useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);

  // ตัวเก็บ feedback + กันกดซ้ำ
  const [selectedDiff, setSelectedDiff] = useState<Diff | null>(null);
  const [sending, setSending] = useState(false);

  const today = useMemo(() => plan?.plan.days?.[dayIndex], [plan, dayIndex]);
  const current = useMemo(() => today?.items?.[exIdx], [today, exIdx]);
  const setsTotal = current?.sets ?? 3;

  // --------- timer helpers ----------
  function clearTimer() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }
  function startCountdown(s: number, next: () => void) {
    setRemain(s);
    setPaused(false);
    clearTimer();
    timerRef.current = setInterval(() => {
      setRemain(prev => {
        if (pausedRef.current) return prev;
        if (prev <= 1) { clearTimer(); next(); return 0; }
        return prev - 1;
      });
    }, 1000);
  }
  function enterWorkIfNeeded() {
    const t = current?.timeSec || 0;
    if (t > 0) { setMode('work'); startCountdown(t, handleWorkDone); }
    else { setMode('manual'); clearTimer(); }
  }
  function enterRestThen(nextStep: () => void) {
    afterRestRef.current = nextStep;
    const r = current?.restSec || 0;
    if (r > 0) { setMode('rest'); startCountdown(r, () => { afterRestRef.current?.(); }); }
    else { nextStep(); }
  }

  // เมื่อเปลี่ยนท่า
  useEffect(() => {
    setSetCount(0);
    setPaused(false);
    enterWorkIfNeeded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exIdx]);

  // โหลดแผน + ตั้งค่า dayIndex จาก param ?day (ถ้ามี)
  useEffect(() => {
    (async () => {
      try {
        // cache
        const cached = await AsyncStorage.getItem('plan_current');
        if (cached) {
          try {
            const obj = JSON.parse(cached);
            if (obj?.plan?.days) setPlan(obj);
            else if (obj?.days) setPlan({ id: 0, version: 0, plan: obj });
          } catch {}
        }

        // fetch
        const p = await request<GetPlanRes>('/api/plan', { method: 'GET' });
        setPlan(p);
        await AsyncStorage.setItem('plan_current', JSON.stringify(p));

        // ใช้ day param ถ้ามี
        if (params?.day) {
          const pday = Number(params.day);
          if (!Number.isNaN(pday)) {
            setDayIndex(Math.max(0, Math.min((p.plan?.days?.length || 1) - 1, pday)));
          } else {
            const wpw = p.plan?.schedule?.daysPerWeek || p.plan?.days?.length || 3;
            const idx = ((new Date().getDay() + 6) % 7) % wpw;
            setDayIndex(idx);
          }
        } else {
          // ไม่ระบุ param → ใช้ day-of-week
          const wpw = p.plan?.schedule?.daysPerWeek || p.plan?.days?.length || 3;
          const idx = ((new Date().getDay() + 6) % 7) % wpw;
          setDayIndex(idx);
        }
      } catch (e: any) {
        if (e?.message === 'not_found') {
          try {
            const created = await request<GetPlanRes>('/api/plan/generate', { method: 'POST' });
            setPlan(created);
            await AsyncStorage.setItem('plan_current', JSON.stringify(created));

            if (params?.day) {
              const pday = Number(params.day);
              if (!Number.isNaN(pday)) {
                setDayIndex(Math.max(0, Math.min((created.plan?.days?.length || 1) - 1, pday)));
              } else {
                const wpw = created.plan?.schedule?.daysPerWeek || created.plan?.days?.length || 3;
                const idx = ((new Date().getDay() + 6) % 7) % wpw;
                setDayIndex(idx);
              }
            } else {
              const wpw = created.plan?.schedule?.daysPerWeek || created.plan?.days?.length || 3;
              const idx = ((new Date().getDay() + 6) % 7) % wpw;
              setDayIndex(idx);
            }
          } catch (err: any) {
            Alert.alert('สร้างแผนไม่สำเร็จ', err?.message || 'เกิดข้อผิดพลาด');
          }
        } else if (e?.message === 'invalid_token' || e?.message === 'missing_token') {
          await AsyncStorage.multiRemove(['token', 'plan_current']);
          router.replace('/login');
          return;
        } else {
          Alert.alert('ดึงแผนไม่สำเร็จ', e?.message || 'เกิดข้อผิดพลาด');
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => clearTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- flow ----------
  function goNextExerciseOrFinish() {
    setPaused(false);
    if (!today) return;
    if (exIdx + 1 < today.items.length) setExIdx(exIdx + 1);
    else onFinishWorkout();
  }

  function handleWorkDone() {
    enterRestThen(() => {
      const nextSet = setCount + 1;
      if (nextSet >= setsTotal) { setSetCount(0); goNextExerciseOrFinish(); }
      else { setSetCount(nextSet); enterWorkIfNeeded(); }
    });
  }

  async function ensureSession(): Promise<number> {
    if (sessionId) return sessionId;
    if (!plan) throw new Error('no_plan');

    const r = await request<CompleteRes>('/api/workout/complete', {
      method: 'POST',
      body: JSON.stringify({ planId: plan.id, dayIndex, durationSec: null, volumeJson: null })
    });

    setSessionId(r.sessionId);
    setNextDayAfterComplete(r.nextDayIndex); // <<— เก็บค่าจาก backend เพื่อนำทางไปวันถัดไป
    return r.sessionId;
  }

  // เปิด modal ก่อน แล้วค่อยบันทึก complete เบื้องหลัง
  async function onFinishWorkout() {
    setSelectedDiff(null);
    setShowFeedback(true);
    clearTimer();
    ensureSession().catch(() => {});
  }

  async function sendFeedback(difficulty: Diff) {
    try {
      if (sending) return;
      setSending(true);

      const sid = await ensureSession(); // จะตั้ง nextDayAfterComplete ให้แล้ว
      const r: any = await request('/api/workout/feedback', {
        method: 'POST',
        body: JSON.stringify({ sessionId: sid, difficulty })
      });

      await AsyncStorage.setItem('feedback_last', difficulty);
      await AsyncStorage.setItem('last_workout_result', JSON.stringify({
        diff: difficulty, adjusted: r?.adjusted, newVersion: r?.newVersion, score: r?.score, ts: Date.now()
      }));

      setShowFeedback(false);
setTimeout(() => {
  router.replace("/analytics");
}, 400);


if (typeof nextDayAfterComplete === 'number') {
  setDayIndex(nextDayAfterComplete);
  router.replace(`/workout?day=${nextDayAfterComplete}`);   // ← พาไป Workout วันถัดไป
} else {
  const totalDays = plan?.plan?.days?.length || 1;
  const fallbackNext = (dayIndex + 1) % totalDays;
  setDayIndex(fallbackNext);
  router.replace(`/workout?day=${fallbackNext}`);           // ← พาไป Workout วันถัดไป
}

    } catch (e:any) {
      Alert.alert('ส่งฟีดแบ็กไม่สำเร็จ', e?.message || 'เกิดข้อผิดพลาด');
    } finally {
      setSending(false);
    }
  }

  // ---------- UI ----------
  if (loading) {
    return (
      <SafeAreaView style={{ flex:1, alignItems:'center', justifyContent:'center' }}>
        <Text>กำลังโหลดแผน...</Text>
      </SafeAreaView>
    );
  }
  if (!today || !current) {
    return (
      <SafeAreaView style={{ flex:1, padding:16 }}>
        <Text style={{ fontSize:18, fontWeight:'700' }}>ยังไม่มีแผนวันนี้</Text>
        <Text style={{ color:'#6B7280', marginTop:8 }}>กลับไปหน้าแผน แล้วกด "เริ่ม" เพื่อสร้าง/โหลดแผน</Text>
        <View style={{ height:12 }} />
        <PrimaryButton label="กลับหน้าแผน" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const total = today.items.length;

  return (
    <SafeAreaView style={{ flex:1 }}>
      <ScrollView contentContainerStyle={{ padding:16, gap:12 }}>
        <Text style={{ fontSize:20, fontWeight:'800' }}>{today.title}</Text>
        <Text style={{ color:'#6B7280' }}>ท่าที่ {exIdx+1}/{total} • เซ็ต {setCount+1}/{current.sets ?? 3}</Text>

        <View style={{ borderWidth:1, borderColor:'#E5E7EB', borderRadius:16, padding:16 }}>
          <Text style={{ fontSize:18, fontWeight:'800', marginBottom:6 }}>{current.name}</Text>
          <Text style={{ color:'#6B7280' }}>
            {(current.sets ?? 3)} เซ็ต · {current.reps ? `${current.reps} ครั้ง` : (current.timeSec ? `${current.timeSec}s` : 'ตามเวลา')}
          </Text>
          {!!current.restSec && <Text style={{ color:'#6B7280' }}>พัก {current.restSec}s</Text>}
          {!!current.equipment && <Text style={{ color:'#6B7280' }}>อุปกรณ์: {current.equipment}</Text>}

          <View style={{ height:16 }} />
          {mode === 'manual' && (
            <>
              <Text style={{ fontSize:48, fontWeight:'900', textAlign:'center' }}>{setCount+1}/{current.sets ?? 3}</Text>
              <View style={{ height:10 }} />
              <PrimaryButton label="จบเซ็ต" onPress={handleWorkDone} />
            </>
          )}

          {mode === 'work' && (
            <View style={{ alignItems:'center' }}>
              <Text style={{ fontSize:56, fontWeight:'900' }}>
                {String(Math.floor(remain/60)).padStart(2,'0')}:{String(remain%60).padStart(2,'0')}
              </Text>
              <View style={{ flexDirection:'row', gap:12, marginTop:12 }}>
                <SecondaryButton
                  label={paused ? 'เล่นต่อ' : 'หยุดชั่วคราว'}
                  onPress={() => setPaused(p => !p)}
                />
                <PrimaryButton label="ข้าม" onPress={handleWorkDone} />
              </View>
            </View>
          )}

          {mode === 'rest' && (
            <View style={{ alignItems:'center' }}>
              <Text style={{ color:'#6B7280', marginBottom:6 }}>พักผ่อน</Text>
              <Text style={{ fontSize:56, fontWeight:'900' }}>
                {String(Math.floor(remain/60)).padStart(2,'0')}:{String(remain%60).padStart(2,'0')}
              </Text>
              <View style={{ flexDirection:'row', gap:12, marginTop:12 }}>
                <SecondaryButton label="+20s" onPress={() => setRemain(v => v + 20)} />
                <PrimaryButton label="ข้าม" onPress={() => { clearTimer(); setRemain(0); afterRestRef.current?.(); }} />
              </View>
            </View>
          )}
        </View>

        <View style={{ flexDirection:'row', justifyContent:'space-between', marginTop:8 }}>
          <SecondaryButton
            label="ก่อนหน้า"
            onPress={() => { if (exIdx > 0) { clearTimer(); setExIdx(exIdx - 1); } }}
            disabled={exIdx===0}
          />
          <PrimaryButton
            label={exIdx+1>=total ? 'จบการออกกำลังกาย' : 'ถัดไป'}
            onPress={() => { clearTimer(); if (exIdx+1>=total) onFinishWorkout(); else setExIdx(exIdx+1); }}
          />
        </View>
      </ScrollView>

      {/* Feedback Modal */}
      <Modal visible={showFeedback} transparent animationType="fade">
        <View style={{ flex:1, backgroundColor:'rgba(0,0,0,0.5)', alignItems:'center', justifyContent:'center' }}>
          <View style={{ backgroundColor:'#fff', padding:20, borderRadius:16, width:'88%' }}>
            <Text style={{ fontSize:18, fontWeight:'800', marginBottom:12, textAlign:'center' }}>
              ให้คำติชมกับโค้ชของคุณ...
            </Text>
            <Text style={{ fontSize:20, fontWeight:'900', textAlign:'center', marginBottom:16 }}>
              คุณรู้สึกอย่างไรกับการ{"\n"}ออกกำลังกายในวันนี้?
            </Text>

            <View style={{ gap:10 }}>
              <Chip label="ง่ายเกินไป"  selected={selectedDiff==='easy'}  onPress={() => setSelectedDiff('easy')} />
              <Chip label="กำลังดี"      selected={selectedDiff==='ok'}    onPress={() => setSelectedDiff('ok')}    filled />
              <Chip label="ยากเกินไป"   selected={selectedDiff==='hard'}  onPress={() => setSelectedDiff('hard')} />
            </View>

            <View style={{ height:14 }} />
            <PrimaryButton
              label={sending ? 'กำลังบันทึก...' : 'เสร็จสิ้น'}
              disabled={!selectedDiff || sending}
              onPress={() => selectedDiff && sendFeedback(selectedDiff)}
            />

            <View style={{ height:12 }} />
            <Pressable onPress={() => setShowFeedback(false)} disabled={sending}>
              <Text style={{ textAlign:'center', color:sending ? '#9CA3AF' : '#6B7280' }}>ยกเลิก</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ---------- UI helpers ---------- */
function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{ paddingVertical:14, borderRadius:12, alignItems:'center', backgroundColor: disabled ? '#E5E7EB' : '#2563EB', flex:1 }}
    >
      <Text style={{ color:'#fff', fontWeight:'800' }}>{label}</Text>
    </TouchableOpacity>
  );
}
function SecondaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{ paddingVertical:14, borderRadius:12, alignItems:'center', borderWidth:1, borderColor: disabled ? '#E5E7EB' : '#111827', flex:1 }}
    >
      <Text style={{ color: disabled ? '#9CA3AF' : '#111827', fontWeight:'700' }}>{label}</Text>
    </TouchableOpacity>
  );
}
function Chip({
  label, onPress, filled, selected, disabled
}: { label: string; onPress: () => void; filled?: boolean; selected?: boolean; disabled?: boolean }) {
  const bg = selected ? '#1D4ED8' : (filled ? '#EFF6FF' : '#fff');
  const color = selected ? '#fff' : '#111827';
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{
        paddingVertical:14, paddingHorizontal:16,
        borderRadius:999, borderWidth:1, borderColor:'#E5E7EB',
        backgroundColor: bg, alignItems:'center', opacity: disabled ? 0.6 : 1
      }}
    >
      <Text style={{ color, fontWeight:'700' }}>{label}</Text>
    </TouchableOpacity>
  );
}
