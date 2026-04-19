import { radius } from "@/theme";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Image, ScrollView, Text, TouchableOpacity, View } from "react-native";

type Tier = "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond" | "Master";

type Leader = {
  id: number;
  name: string;
  avatar: string;
  streakDays: number;
  tier?: Tier;
  badges?: string[];
};

type Friend = {
  id: number;
  name: string;
  avatar: string;
  streakDays: number;
  tier: Tier;
  online: boolean;
  lastActiveMin?: number; // ถ้า online=false จะใช้ข้อความ "เมื่อ X ชั่วโมงแล้ว"
  unread?: number;        // ตัวเลขแจ้งเตือนสีส้มเล็กๆ บนรูปโปรไฟล์
};

const UI = {
  brand: "#111827",
  sub: "#6B7280",
  muted: "#9CA3AF",
  bg: "#F9FAFB",
  card: "#FFFFFF",
  line: "#E5E7EB",
  success: "#059669",
  warn: "#F59E0B",
  yellowSoft: "#FFF7D6",
  yellowLine: "#FDE68A",
  orangeSoft: "#FFF1E0",
  orangeLine: "#FECBA1",
};

const TABS = [
  { key: "rank", label: "แรงค์" },
  { key: "friends", label: "เพื่อน" },
] as const;
type TabKey = typeof TABS[number]["key"];

export default function Leaderboard() {
  const [tab, setTab] = useState<TabKey>("rank");

  // ---- mock data สำหรับแท็บแรงค์ ----
  const me = { rank: 8, tier: "Gold" as const, streak: 15, best: 28, total: 89, score: 1250, weeklyGoal: { target: 5, done: 4 } };
  const leaders: Leader[] = useMemo(
    () => [
      { id: 1, name: "Sarah Johnson", avatar: "https://i.pravatar.cc/300?img=12", streakDays: 76, tier: "Silver" },
      { id: 2, name: "Alex Rodriguez", avatar: "https://i.pravatar.cc/300?img=20", streakDays: 92, tier: "Master", badges: ["👑"] },
      { id: 3, name: "Mike Chen", avatar: "https://i.pravatar.cc/300?img=5", streakDays: 63, tier: "Gold" },
      { id: 4, name: "Emily Davis", avatar: "https://i.pravatar.cc/300?img=32", streakDays: 58, tier: "Gold" },
      { id: 5, name: "Kenji Sato", avatar: "https://i.pravatar.cc/300?img=55", streakDays: 47, tier: "Silver" },
      { id: 6, name: "Amina Ali", avatar: "https://i.pravatar.cc/300?img=45", streakDays: 41, tier: "Bronze" },
      { id: 7, name: "Lucas Meyer", avatar: "https://i.pravatar.cc/300?img=29", streakDays: 37, tier: "Bronze" },
      { id: 8, name: "คุณ", avatar: "https://i.pravatar.cc/300?img=1", streakDays: me.streak, tier: "Gold" },
      { id: 9, name: "Nina Park", avatar: "https://i.pravatar.cc/300?img=14", streakDays: 11, tier: "Bronze" },
      { id: 10, name: "Diego Costa", avatar: "https://i.pravatar.cc/300?img=22", streakDays: 7, tier: "Bronze" },
    ],
    []
  );

  // ---- mock data สำหรับแท็บเพื่อน ----
  const friends: Friend[] = useMemo(
    () => [
      { id: 11, name: "Sarah Johnson", avatar: "https://i.pravatar.cc/300?img=12", streakDays: 23, tier: "Diamond", online: true, unread: 1 },
      { id: 12, name: "Mike Chen", avatar: "https://i.pravatar.cc/300?img=5", streakDays: 18, tier: "Gold", online: false, lastActiveMin: 2 * 60, unread: 1 },
      { id: 13, name: "Emma Wilson", avatar: "https://i.pravatar.cc/300?img=30", streakDays: 31, tier: "Master", online: true },
      { id: 14, name: "David Kim", avatar: "https://i.pravatar.cc/300?img=26", streakDays: 12, tier: "Platinum", online: false, lastActiveMin: 4 * 60 + 30 },
      { id: 15, name: "Lisa Park", avatar: "https://i.pravatar.cc/300?img=15", streakDays: 8, tier: "Silver", online: true },
      { id: 16, name: "Tom Anderson", avatar: "https://i.pravatar.cc/300?img=22", streakDays: 6, tier: "Bronze", online: false, lastActiveMin: 12 * 60 },
    ],
    []
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: UI.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      {/* Tabs */}
      <View style={{ flexDirection: "row", alignSelf: "center", backgroundColor: UI.card, borderRadius: 999, padding: 4, gap: 6 }}>
        {TABS.map(t => (
          <TouchableOpacity
            key={t.key}
            onPress={() => setTab(t.key)}
            style={{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, backgroundColor: tab === t.key ? UI.brand : "transparent" }}
          >
            <Text style={{ color: tab === t.key ? "#fff" : UI.sub, fontWeight: "700" }}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "rank" ? (
        <>
          {/* Header + Filter pill */}
          <View style={{ alignItems: "center", gap: 8 }}>
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <Ionicons name="trophy" size={18} color={UI.warn} />
              <Text style={{ fontWeight: "800", color: UI.brand, fontSize: 16 }}>ลีดเดอร์บอร์ด</Text>
              <Ionicons name="trophy" size={18} color={UI.warn} />
            </View>
            <View style={{ flexDirection: "row", backgroundColor: UI.card, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12, gap: 8, borderWidth: 1, borderColor: UI.line }}>
              <Ionicons name="calendar-outline" size={16} color={UI.muted} />
              <Text style={{ color: UI.muted, fontWeight: "600" }}>มกราคม 2025</Text>
              <Text style={{ color: UI.muted }}>•</Text>
              <MaterialCommunityIcons name="fire" size={16} color={UI.muted} />
              <Text style={{ color: UI.muted }}>วันออกกำลังกายติดต่อกัน</Text>
            </View>
          </View>

          {/* My summary card */}
          <View style={{ backgroundColor: UI.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: UI.line, gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ color: UI.sub, fontWeight: "700" }}>#{me.rank} อันดับของคุณ</Text>
                <View style={{ backgroundColor: UI.yellowSoft, paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, borderColor: UI.yellowLine }}>
                  <Text style={{ color: UI.warn, fontWeight: "700" }}>{me.tier}</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <MaterialCommunityIcons name="fire" size={18} color={UI.warn} />
                <Text style={{ fontWeight: "800", color: UI.brand }}>{me.streak}</Text>
                <Text style={{ color: UI.sub }}>วันติดต่อกัน</Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
              <Stat label="สูงสุด" value={me.best} />
              <Stat label="รวมทั้งหมด" value={me.total} />
              <Stat label="คะแนน" value={me.score} />
            </View>

            <View style={{ marginTop: 10 }}>
              <Text style={{ color: UI.sub, marginBottom: 6 }}>
                เป้าหมายรายสัปดาห์ <Text style={{ color: UI.brand, fontWeight: "800" }}>{me.weeklyGoal.done}/{me.weeklyGoal.target} วัน</Text>
              </Text>
              <ProgressBar ratio={me.weeklyGoal.done / me.weeklyGoal.target} />
            </View>
          </View>

          {/* Top 3 */}
          <View style={{ flexDirection: "row", gap: 10 }}>
            {leaders.slice(0, 3).map((u, idx) => (
              <TopCard key={u.id} user={u} rank={idx + 1} />
            ))}
          </View>

          {/* All list */}
          <Text style={{ marginTop: 6, color: UI.sub, fontWeight: "700" }}>รายชื่อทั้งหมด</Text>
          <View style={{ backgroundColor: UI.card, borderRadius: radius.lg, borderWidth: 1, borderColor: UI.line }}>
            {leaders.map((u, i) => (
              <RankRow key={u.id} user={u} rank={i + 1} isMe={u.name === "คุณ"} />
            ))}
          </View>
        </>
      ) : (
        <>
          {/* Header "รายชื่อเพื่อน" + ชิปจำนวน */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View>
              <Text style={{ color: UI.brand, fontWeight: "800", fontSize: 16 }}>รายชื่อเพื่อน</Text>
              <Text style={{ color: UI.sub, marginTop: 2 }}>แชร์แรงบันดาลใจและติดตามความก้าวหน้าร่วมกัน</Text>
            </View>
            <View style={{ backgroundColor: UI.card, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: UI.line }}>
              <Text style={{ color: UI.sub, fontWeight: "700" }}>{friends.length} เพื่อน</Text>
            </View>
          </View>

          {/* หัวข้อย่อย + ปุ่มเพิ่มเพื่อน */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
            <Text style={{ color: UI.brand, fontWeight: "700" }}>รายชื่อเพื่อน ({friends.length})</Text>
            <TouchableOpacity>
              <Text style={{ color: UI.brand, fontWeight: "800" }}>+ เพิ่มเพื่อน</Text>
            </TouchableOpacity>
          </View>

          {/* รายการเพื่อน */}
          <View style={{ backgroundColor: UI.card, borderRadius: radius.lg, borderWidth: 1, borderColor: UI.line }}>
            {friends.map((f, idx) => (
              <FriendRow key={f.id} friend={f} first={idx === 0} />
            ))}
          </View>

          {/* พื้นที่ “รายการเชิญที่กำลังดำเนินอยู่” */}
          <View style={{ backgroundColor: UI.card, borderRadius: radius.lg, borderWidth: 1, borderColor: UI.line, padding: 14 }}>
            <Text style={{ color: UI.brand, fontWeight: "700" }}>รายการเชิญที่กำลังดำเนินอยู่</Text>
            <Text style={{ color: UI.sub, marginTop: 6 }}>ยังไม่มีคำเชิญใหม่</Text>
          </View>
        </>
      )}
    </ScrollView>
  );
}

/* ---------- Components (Rank tab) ---------- */

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Text style={{ color: UI.sub }}>{label}</Text>
      <Text style={{ color: UI.brand, fontWeight: "900", fontSize: 18, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

function ProgressBar({ ratio }: { ratio: number }) {
  const pct = Math.max(0, Math.min(1, ratio));
  return (
    <View style={{ height: 10, borderRadius: 999, backgroundColor: "#EEE" }}>
      <View style={{ height: 10, width: `${pct * 100}%`, borderRadius: 999, backgroundColor: UI.success }} />
    </View>
  );
}

function TopCard({ user, rank }: { user: Leader; rank: number }) {
  const crown = rank === 1 ? UI.warn : rank === 2 ? UI.muted : "#F4C06B";
  const bg = rank === 1 ? UI.yellowSoft : UI.card;
  const bd = rank === 1 ? UI.yellowLine : UI.line;
  return (
    <View style={{ flex: 1, backgroundColor: bg, borderWidth: 1, borderColor: bd, borderRadius: radius.lg, padding: 12, alignItems: "center", gap: 8 }}>
      <View style={{ position: "absolute", top: 10, right: 10 }}>
        <MaterialCommunityIcons name="crown" size={18} color={crown} />
      </View>
      <Image source={{ uri: user.avatar }} style={{ width: 54, height: 54, borderRadius: 999 }} />
      <Text numberOfLines={1} style={{ maxWidth: 100, fontWeight: "700", color: UI.brand }}>
        {user.name}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <MaterialCommunityIcons name="fire" size={16} color={UI.warn} />
        <Text style={{ fontWeight: "800", color: UI.brand }}>{user.streakDays}</Text>
        <Text style={{ color: UI.sub }}>วัน</Text>
      </View>
      {!!user.tier && (
        <View style={{ backgroundColor: "#fff", paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, borderColor: UI.line }}>
          <Text style={{ color: UI.sub, fontWeight: "700" }}>{user.tier}</Text>
        </View>
      )}
    </View>
  );
}

function RankRow({ user, rank, isMe }: { user: Leader; rank: number; isMe?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: rank === 1 ? 0 : 1, borderColor: UI.line }}>
      <Text style={{ width: 26, textAlign: "left", color: UI.sub, fontWeight: "700" }}>#{rank}</Text>
      <Image source={{ uri: user.avatar }} style={{ width: 38, height: 38, borderRadius: 999, marginRight: 10 }} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: isMe ? UI.brand : "#111827", fontWeight: isMe ? "900" : "700" }}>
          {user.name}
        </Text>
        <Text style={{ color: UI.sub }}>{user.tier ? `${user.tier}` : "—"} · {user.badges?.length ? `${user.badges.length} เหรียญรางวัล` : "0 เหรียญรางวัล"}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <MaterialCommunityIcons name="fire" size={16} color={UI.warn} />
        <Text style={{ color: UI.brand, fontWeight: "800" }}>{user.streakDays}</Text>
        <Text style={{ color: UI.sub }}>วัน</Text>
      </View>
    </View>
  );
}

/* ---------- Components (Friends tab) ---------- */

function TierPill({ tier }: { tier: Tier }) {
  const map: Record<Tier, { bc: string; text: string; bd: string }> = {
    Bronze:   { bc: "#FFF5EA", text: "#B45309", bd: "#FCD19B" },
    Silver:   { bc: "#F4F6FA", text: "#6B7280", bd: "#D1D5DB" },
    Gold:     { bc: "#FFF7D6", text: "#B08900", bd: "#FDE68A" },
    Platinum: { bc: "#EEF8FF", text: "#2563EB", bd: "#BFDBFE" },
    Diamond:  { bc: "#ECFEFF", text: "#0891B2", bd: "#A5F3FC" },
    Master:   { bc: "#F1F5F9", text: "#0F172A", bd: "#CBD5E1" },
  };
  const c = map[tier];
  return (
    <View style={{ backgroundColor: c.bc, paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, borderColor: c.bd }}>
      <Text style={{ color: c.text, fontWeight: "700" }}>{tier}</Text>
    </View>
  );
}

function PresenceDot({ online }: { online: boolean }) {
  const col = online ? "#22C55E" : "#9CA3AF";
  return <View style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: col, borderWidth: 2, borderColor: "#fff" }} />;
}

function timeAgo(min?: number) {
  if (!min || min <= 0) return "ออนไลน์";
  if (min < 60) return `เมื่อ ${min} นาทีแล้ว`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `เมื่อ ${h} ชม. ${m} นาทีแล้ว` : `เมื่อ ${h} ชั่วโมงแล้ว`;
}

function ChallengeButton() {
  return (
    <TouchableOpacity style={{ backgroundColor: UI.orangeSoft, borderColor: UI.orangeLine, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12 }}>
      <Text style={{ color: UI.warn, fontWeight: "800" }}>ท้าทาย</Text>
    </TouchableOpacity>
  );
}

function FriendRow({ friend, first }: { friend: Friend; first: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderColor: UI.line }}>
      {/* Avatar + badges */}
      <View style={{ marginRight: 10 }}>
        <View>
          <Image source={{ uri: friend.avatar }} style={{ width: 42, height: 42, borderRadius: 999 }} />
          {/* presence dot */}
          <View style={{ position: "absolute", right: -2, bottom: -2 }}>
            <PresenceDot online={friend.online} />
          </View>
          {/* unread badge (ส้ม) */}
          {!!friend.unread && (
            <View style={{ position: "absolute", left: -6, top: -6, backgroundColor: "#FB923C", width: 18, height: 18, borderRadius: 999, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" }}>
              <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{friend.unread}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Name + meta */}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text numberOfLines={1} style={{ color: UI.brand, fontWeight: "800", maxWidth: 160 }}>{friend.name}</Text>
          <TierPill tier={friend.tier} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <MaterialCommunityIcons name="fire" size={16} color={UI.warn} />
            <Text style={{ color: UI.brand, fontWeight: "700" }}>{friend.streakDays}</Text>
            <Text style={{ color: UI.sub }}>วันติดต่อกัน</Text>
          </View>
          <Text style={{ color: UI.sub }}>·</Text>
          {friend.online ? (
            <Text style={{ color: UI.success, fontWeight: "700" }}>ออนไลน์</Text>
          ) : (
            <Text style={{ color: UI.sub }}>{timeAgo(friend.lastActiveMin)}</Text>
          )}
        </View>
      </View>

      {/* Action */}
      <ChallengeButton />
    </View>
  );
}
