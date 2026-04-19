import { radius } from "@/theme";
import { Image, ScrollView, Text, View } from "react-native";

export default function Feed() {
  return (
    <ScrollView style={{ flex:1, backgroundColor:"#fff" }} contentContainerStyle={{ padding:16, gap:16 }}>
      <Text style={{ fontSize:22, fontWeight:"800", color:"#111827" }}>โพสต์</Text>
      {[1,2].map(i=>(
        <View key={i} style={{ borderWidth:1, borderColor:"#E5E7EB", borderRadius: radius.lg, padding:12 }}>
          <Text style={{ fontWeight:"700" }}>สมาชิก · 2 ชม.ที่แล้ว</Text>
          <Text style={{ marginTop:8, color:"#111827" }}>#MorningWorkout 💪</Text>
          <Image source={{ uri:"https://images.unsplash.com/photo-1558611848-73f7eb4001a1?w=1200&q=80" }} style={{ height:200, borderRadius: radius.md, marginTop:10 }} />
          <Text style={{ marginTop:8, color:"#6B7280" }}>45 ❤️ · 12 💬</Text>
        </View>
      ))}
    </ScrollView>
  );
}
