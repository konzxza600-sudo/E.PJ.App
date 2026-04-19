import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown:false, tabBarActiveTintColor:"#111827" }}>
      <Tabs.Screen name="index"        options={{ title:"แผนออกกำลัง", tabBarIcon:({color,size})=><Ionicons name="barbell-outline" color={color} size={size}/> }} />
      <Tabs.Screen name="feed"         options={{ title:"โพสต์",       tabBarIcon:({color,size})=><Ionicons name="chatbubbles-outline" color={color} size={size}/> }} />
      <Tabs.Screen name="leaderboard"  options={{ title:"โซเชียล",     tabBarIcon:({color,size})=><Ionicons name="trophy-outline" color={color} size={size}/> }} />
      <Tabs.Screen name="analytics"    options={{ title:"ผลการฝึก",    tabBarIcon:({color,size})=><Ionicons name="stats-chart-outline" color={color} size={size}/> }} />
      <Tabs.Screen name="profile"      options={{ title:"โปรไฟล์",     tabBarIcon:({color,size})=><Ionicons name="person-circle-outline" color={color} size={size}/> }} />
    </Tabs>
  );
}
