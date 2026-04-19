import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

function formatNumber(n: number | string) {
  const v = Number(n);
  if (!isFinite(v)) return String(n ?? "-");
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(v % 1_000_000 ? 1 : 0) + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(v % 1_000 ? 1 : 0) + "K";
  return String(v);
}

export type StatsBarProps = {
  following: number | string; // กำลังติดตาม
  followers: number | string; // ผู้ติดตาม
  likes: number | string;     // ถูกใจ
  onPressFollowing?: () => void;
  onPressFollowers?: () => void;
  onPressLikes?: () => void;
};

export default function StatsBar({
  following,
  followers,
  likes,
  onPressFollowing,
  onPressFollowers,
  onPressLikes,
}: StatsBarProps) {
  const Item = ({
    label,
    value,
    onPress,
  }: { label: string; value: number | string; onPress?: () => void }) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      style={{ flex: 1, alignItems: "center" }}
    >
      <Text style={{ fontSize: 18, fontWeight: "800" }}>{formatNumber(value)}</Text>
      <Text style={{ color: "#6B7280", marginTop: 2 }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "#fff",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#E5E7EB",
        paddingVertical: 10,
      }}
    >
      <Item label="กำลังติดตาม" value={following} onPress={onPressFollowing} />
      <View style={{ width: 1, height: 28, backgroundColor: "#E5E7EB" }} />
      <Item label="ผู้ติดตาม" value={followers} onPress={onPressFollowers} />
      <View style={{ width: 1, height: 28, backgroundColor: "#E5E7EB" }} />
      <Item label="ถูกใจ" value={likes} onPress={onPressLikes} />
    </View>
  );
}
