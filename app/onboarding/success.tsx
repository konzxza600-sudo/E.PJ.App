import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Text, TouchableOpacity, View } from "react-native";

export default function Success() {
  const router = useRouter();
  const { name } = useLocalSearchParams<{ name?: string }>();
  useEffect(()=>{ const t=setTimeout(()=>router.replace("/(tabs)"),1500); return ()=>clearTimeout(t); },[router]);

  return (
    <View style={{ flex:1, backgroundColor:"#fff" }}>
      <Stack.Screen options={{ headerShown:false }} />
      <View style={{ flex:1, justifyContent:"center", alignItems:"center", padding:24, gap:12 }}>
        <Text style={{ fontSize:22, fontWeight:"800" }}>บันทึกข้อมูลสำเร็จ</Text>
        <Text style={{ color:"#475569", textAlign:"center" }}>
          {name ? `ขอบคุณ ${name}! กำลังพาไปหน้าหลัก...` : "ข้อมูลของคุณถูกบันทึกแล้ว กำลังพาไปหน้าหลัก..."}
        </Text>
        <TouchableOpacity onPress={()=>router.replace("/(tabs)")}
          style={{ backgroundColor:"#16A34A", paddingHorizontal:20, paddingVertical:12, borderRadius:12 }}>
          <Text style={{ color:"#fff", fontWeight:"700" }}>ไปหน้าหลักทันที</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
