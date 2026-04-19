import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";


export default function PlanScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<any>(null);
  const [today, setToday] = useState<any>(null);

  useEffect(() => {
    (async () => {
      try {
        const p = await AsyncStorage.getItem("plan_current");
        const w = await AsyncStorage.getItem("workout_today");
        setPlan(p ? JSON.parse(p) : null);
        setToday(w ? JSON.parse(w) : null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <View style={{ flex:1, alignItems:"center", justifyContent:"center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!plan || !today) {
    return (
      <View style={{ flex:1, padding:16, justifyContent:"center" }}>
        <Text>
          ยังไม่มีแผนในเครื่อง — กลับไปหน้า "แผนออกกำลังกายที่เหมาะกับคุณ" แล้วกด "เริ่ม" เพื่อสร้าง/ดึงแผน
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex:1 }}>
      <ScrollView contentContainerStyle={{ padding:16, gap:12, paddingBottom:96 }}>
        <Text style={{ fontSize:22, fontWeight:"800" }}>แผนวันนี้: {today.title}</Text>
        <Text style={{ color:"#6B7280" }}>จำนวนท่า: {today.items?.length || 0}</Text>

        {today.items?.map((it: any, idx: number) => (
          <View key={idx} style={{ borderWidth:1, borderColor:"#E5E7EB", borderRadius:12, padding:12 }}>
            <Text style={{ fontWeight:"700" }}>{it.name}</Text>
            <Text style={{ color:"#6B7280" }}>
              {it.sets ? `${it.sets} เซ็ต` : ""}
              {it.reps ? ` × ${it.reps} ครั้ง` : ""}
              {it.timeSec ? ` • ${it.timeSec}s` : ""}
              {it.restSec ? ` • พัก ${it.restSec}s` : ""}
            </Text>
            {it.equipment ? <Text style={{ color:"#6B7280" }}>อุปกรณ์: {it.equipment}</Text> : null}
          </View>
        ))}
      </ScrollView>

      {/* ปุ่มลอย “เริ่ม” ไปหน้า workout */}
      <View style={{ position:"absolute", left:16, right:16, bottom:16 }}>
        <TouchableOpacity
          onPress={() => router.push("/workout")}
          style={{
            backgroundColor:"#2563EB",
            paddingVertical:14,
            borderRadius:14,
            alignItems:"center",
            shadowColor:"#000",
            shadowOpacity:0.15,
            shadowRadius:8,
            elevation:3
          }}
        >
          <Text style={{ color:"#fff", fontWeight:"800", fontSize:16 }}>เริ่ม</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
