import { colors, radius } from "@/theme";
import type { Plan } from "@/utils/api"; // ✅ ใช้ชนิดจาก utils/api
import { generatePlan, getPlan, getPlanProgress } from "@/utils/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";


// ชนิดของวันฝึกให้ผูกกับ Plan จริง เพื่อไม่ให้ชนกัน
type WorkoutDay = Plan["workouts"][number];

// Fallback เฉพาะกรณี endpoint progress ยังไม่พร้อม
function pickTodayWorkout(plan: Plan): { idx: number; w: WorkoutDay } {
  const wpw = plan?.schedule?.workoutsPerWeek || plan.workouts.length || 3;
  const today = new Date();
  const dayIdx = ((today.getDay() + 6) % 7) % wpw; // 0..wpw-1 (จันทร์เริ่ม)
  const idx = Math.max(0, Math.min(plan.workouts.length - 1, dayIdx));
  return { idx, w: plan.workouts[idx] || plan.workouts[0] };
}

export default function Plans() {
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [todayW, setTodayW] = useState<WorkoutDay | null>(null);
  const [currentDayIndex, setCurrentDayIndex] = useState<number>(0);
  const isMounted = useRef(true);

  const fetchPlan = useCallback(async () => {
    setLoading(true);
    try {
      // 1) มีแผนไหม? ถ้าไม่มีให้ generate
      let p: Plan | null = null;
      try {
        p = await getPlan(); // { schedule:{weeks,workoutsPerWeek}, workouts[], meta }
      } catch (e: any) {
        if (String(e?.message).includes("not_found")) {
          const g = await generatePlan(); // { plan: Plan }
          p = g?.plan;
        } else {
          throw e;
        }
      }
      if (!p || !Array.isArray(p.workouts) || p.workouts.length === 0) {
        throw new Error("โหลดแผนไม่สำเร็จ");
      }

      // 2) ขอ progress จาก server → ได้ index ปัจจุบัน (วันที่จะฝึก)
      let idx = 0;
      try {
        const prog = await getPlanProgress(); // { planId, currentDayIndex, totalDays }
        const maxIdx = Math.max(0, p.workouts.length - 1);
        idx = Math.max(0, Math.min(maxIdx, Number(prog.currentDayIndex ?? 0)));
      } catch {
        // กรณี endpoint progress ยังไม่พร้อม → fallback
        const fb = pickTodayWorkout(p);
        idx = fb.idx;
      }

      const w = p.workouts[idx] || p.workouts[0];

      if (!isMounted.current) return;
      setPlan(p);
      setCurrentDayIndex(idx);
      setTodayW(w);

      // 3) เก็บ cache
      await AsyncStorage.setItem("plan_current", JSON.stringify(p));
      await AsyncStorage.setItem("workout_today", JSON.stringify(w));
      await AsyncStorage.setItem("plan_current_day_index", String(idx));
    } catch (e: any) {
      if (!isMounted.current) return;
      Alert.alert("ผิดพลาด", e?.message || "ไม่สามารถโหลดแผนได้");
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      isMounted.current = true;
      fetchPlan();
      return () => {
        isMounted.current = false;
      };
    }, [fetchPlan])
  );

  const onStart = useCallback(() => {
    if (loading || !plan) return;
    // โปรเจกต์นี้มี app/workout/index.tsx → ส่ง day เป็น query param
    router.push("/plan"); 
  }, [loading, plan, currentDayIndex]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: "800", color: colors.text }}>FitTracker</Text>

      {/* Search box */}
      <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 12 }}>
        <TextInput placeholder="ค้นหาแผนออกกำลังกาย..." />
        <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
          <TouchableOpacity
            style={{ backgroundColor: colors.chip, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md }}
          >
            <Text>ทุกระดับ</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{ backgroundColor: colors.chip, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md }}
          >
            <Text>ตัวกรอง</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* การ์ดแผนที่เหมาะกับคุณ */}
      <View
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.xl,
          overflow: "hidden",
          backgroundColor: "#E6FFF4",
        }}
      >
        <Image
          source={{ uri: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=1200&q=80" }}
          style={{ width: "100%", height: 140 }}
        />
        <View style={{ padding: 16, gap: 6 }}>
          <Text style={{ fontSize: 18, fontWeight: "900" }}>แผนออกกำลังกายที่เหมาะกับคุณ</Text>

          {loading ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ActivityIndicator />
              <Text style={{ color: colors.sub }}>กำลังโหลดแผน…</Text>
            </View>
          ) : todayW ? (
            <Text style={{ color: colors.sub }}>
              วันนี้: {todayW.title} • {todayW.items.length} ท่า
            </Text>
          ) : (
            <Text style={{ color: colors.sub }}>กด “เริ่ม” เพื่อสร้างแผนส่วนตัว</Text>
          )}

          {/* ปุ่มเริ่ม */}
          <TouchableOpacity
            onPress={onStart}
            disabled={loading || !plan}
            style={{
              marginTop: 10,
              backgroundColor: loading || !plan ? "#6B7280" : "#10B981",
              paddingVertical: 12,
              borderRadius: 12,
              alignItems: "center",
            }}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: "#fff", fontWeight: "800" }}>
                เริ่ม{todayW ? ` (วัน ${currentDayIndex + 1})` : ""}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* การ์ดตัวอย่างอื่น ๆ */}
      {[1, 2].map((i) => (
        <View key={i} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: "hidden" }}>
          <Image
            source={{ uri: "https://images.unsplash.com/photo-1594737625785-c6683fcde275?w=1200&q=80" }}
            style={{ width: "100%", height: 160 }}
          />
          <View style={{ padding: 12 }}>
            <Text style={{ fontWeight: "800" }}>Full Body Strength</Text>
            <Text style={{ color: colors.sub }}>60 นาที • 12 ท่า • 450 แคล</Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
