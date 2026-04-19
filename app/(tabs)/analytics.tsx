import { radius } from "@/theme";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import React from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL || "http://nindam.sytes.net:3027";

type LastResult = {
  diff?: "easy" | "ok" | "hard";
  adjusted?: boolean;
  newVersion?: number;
  score?: number;
  ts?: number;
};

type AnalyticsData = {
  total_sessions?: number;
  total_duration?: number;
  avg_difficulty?: number;
};

const Card = ({ title, value, sub }: { title: string; value: string; sub?: string }) => (
  <View
    style={{
      borderWidth: 1,
      borderColor: "#E5E7EB",
      borderRadius: radius.lg,
      padding: 14,
      backgroundColor: "#fff",
    }}
  >
    <Text style={{ fontWeight: "700" }}>{title}</Text>
    <Text style={{ fontSize: 28, fontWeight: "800", marginTop: 8 }}>{value}</Text>
    {sub ? <Text style={{ color: "#059669", marginTop: 6 }}>{sub}</Text> : null}
  </View>
);

function diffTh(d?: string) {
  if (d === "easy") return "ง่าย";
  if (d === "hard") return "ยาก";
  return "กำลังดี";
}

export default function Analytics() {
  const [banner, setBanner] = React.useState<LastResult | null>(null);
  const [data, setData] = React.useState<AnalyticsData | null>(null);
  const [loading, setLoading] = React.useState(true);

  // ✅ โหลดผล analytics จาก backend
  const loadAnalytics = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/analytics`);
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error("โหลด analytics ไม่สำเร็จ:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  // ✅ โหลดทั้ง analytics และผลล่าสุดจาก local เมื่อเข้าหน้านี้
  useFocusEffect(
    React.useCallback(() => {
      let alive = true;
      (async () => {
        try {
          await loadAnalytics();

          const raw = await AsyncStorage.getItem("last_workout_result");
          if (!alive) return;
          if (raw) {
            const data: LastResult = JSON.parse(raw);
            if (!data.ts || Date.now() - data.ts < 2 * 60 * 1000) setBanner(data);
            await AsyncStorage.removeItem("last_workout_result");
          }
        } catch (e) {
          console.error(e);
        }
      })();
      return () => {
        alive = false;
      };
    }, [loadAnalytics])
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
    >
      {/* แบนเนอร์ผลล่าสุด */}
      {banner && (
        <View
          style={{
            backgroundColor: "#E6FFF4",
            borderRadius: radius.lg,
            padding: 12,
            borderWidth: 1,
            borderColor: "#A7F3D0",
          }}
        >
          <Text style={{ fontWeight: "800" }}>บันทึกสำเร็จ 🎉</Text>
          <Text>ความรู้สึกวันนี้: {diffTh(banner.diff)}</Text>
          <Text>
            {banner.adjusted
              ? `ปรับแผนอัตโนมัติแล้ว (เวอร์ชัน ${banner.newVersion ?? "-"})`
              : `ยังไม่ต้องปรับแผน (เวอร์ชัน ${banner.newVersion ?? "-"})`}
          </Text>
          {typeof banner.score === "number" ? (
            <Text>คะแนนเฉลี่ยล่าสุด: {banner.score.toFixed(2)}</Text>
          ) : null}
          <TouchableOpacity onPress={() => setBanner(null)} style={{ marginTop: 8, alignSelf: "flex-end" }}>
            <Text style={{ color: "#2563EB", fontWeight: "700" }}>ปิด</Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={{ fontSize: 22, fontWeight: "800" }}>ผลการฝึก</Text>

      {loading ? (
        <Text>กำลังโหลด...</Text>
      ) : (
        <>
          <Card
            title="จำนวนครั้งที่ฝึก"
            value={`${data?.total_sessions ?? 0}`}
            sub="รวมทั้งหมดที่บันทึกไว้"
          />
          <Card
            title="เวลาฝึกรวม"
            value={`${Math.round((data?.total_duration || 0) / 60)} นาที`}
          />
          <Card
            title="ความยากเฉลี่ย"
            value={
              data?.avg_difficulty
                ? data.avg_difficulty.toFixed(2)
                : "-"
            }
            sub="1=ง่าย, 2=กลาง, 3=ยาก"
          />
        </>
      )}
    </ScrollView>
  );
}
