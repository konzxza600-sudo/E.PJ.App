// app/index.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
// (ออปชัน) import { ensurePlan } from "@/utils/api";

export default function Gate() {
  useEffect(() => {
    (async () => {
      const token = await AsyncStorage.getItem("token");
      if (!token) return router.replace("/login");
      // (ออปชัน) รอให้แน่ใจว่ามีแผนก่อนเข้าหน้าแท็บ
      // try { await ensurePlan(); } catch {}
      router.replace("/(tabs)");
    })();
  }, []);
  return <View style={{flex:1,alignItems:"center",justifyContent:"center"}}><ActivityIndicator /></View>;
}
