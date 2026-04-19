import AsyncStorage from "@react-native-async-storage/async-storage";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";

// Theme
import { colors, radius } from "@/theme";
// API helpers (from your utils/api.ts)
import { apiGet, apiJson, apiUpload } from "@/utils/api";


// ---- Types ----
interface SocialStats {
  followers: number;
  following: number;
  likes: number;
}

interface ProfileMe {
  id: number;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
}

// ---- Utils ----
function fmt(n: number | string) {
  const v = Number(n);
  if (!isFinite(v)) return String(n ?? "-");
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(v % 1_000_000 ? 1 : 0) + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(v % 1_000 ? 1 : 0) + "K";
  return String(v);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827" }}>{title}</Text>
      <View style={{ borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, backgroundColor: "#fff" }}>{children}</View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Text style={{ fontSize: 18, fontWeight: "800" }}>{fmt(value)}</Text>
      <Text style={{ color: "#6B7280", marginTop: 2 }}>{label}</Text>
    </View>
  );
}

function SolidButton({ label, onPress, disabled }: { label: string; onPress?: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{ backgroundColor: disabled ? "#9CA3AF" : colors.primary, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.lg, alignItems: "center" }}
    >
      <Text style={{ color: "#fff", fontWeight: "700" }}>{label}</Text>
    </TouchableOpacity>
  );
}

function OutlineButton({ label, onPress, danger }: { label: string; onPress?: () => void; danger?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ borderWidth: 1, borderColor: danger ? "#DC2626" : "#D1D5DB", paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.lg, alignItems: "center" }}
    >
      <Text style={{ color: danger ? "#DC2626" : "#111827", fontWeight: "700" }}>{label}</Text>
    </TouchableOpacity>
  );
}


export default function ProfileScreen() {
  const tabH = useBottomTabBarHeight();

  // data
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [profile, setProfile] = useState<ProfileMe | null>(null);
  // เพิ่ม posts ลงในสถิติ เพื่อให้เหมือน IG
  const [stats, setStats] = useState<SocialStats & { posts?: number }>({ followers: 0, following: 0, likes: 0, posts: 0 });

  // editable fields
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [username, setUsername] = useState("");
  const [website, setWebsite] = useState("");
  const [location, setLocation] = useState("");

  // UI state
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"grid" | "tagged" | "profile">("grid");

  const avatarSrc = useMemo(() => {
    if (!profile?.avatarUrl) return null;
    return { uri: profile.avatarUrl } as const;
  }, [profile?.avatarUrl]);


  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = await apiGet<ProfileMe & {
  email?: string; username?: string; website?: string; location?: string; avatar_url?: string | null
}>("/api/profile/me");

const BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || "http://nindam.sytes.net:3027").replace(/\/+$/, "");
const rawAvatar = (p as any)?.avatarUrl ?? (p as any)?.avatar_url ?? null;
const fullAvatar = rawAvatar
  ? (/^https?:\/\//i.test(rawAvatar) ? rawAvatar : `${BASE}${rawAvatar}`)
  : null;

// เก็บเป็น camel + URL เต็ม
setProfile({ ...(p as any), avatarUrl: fullAvatar });

// …จากนั้นค่อยคำนวณชื่อและ set state อื่นๆ
const fallbackFromEmail = p?.email?.split?.("@")?.[0] ?? "";
const dn =
  p?.displayName || (p as any)?.name || (p as any)?.display_name || fallbackFromEmail;
setDisplayName(dn);
setBio(p?.bio || "");
setUsername((p as any)?.username || "");
setWebsite((p as any)?.website || "");
setLocation((p as any)?.location || "");


      const s = await apiGet<SocialStats & { posts?: number }>("/api/social/stats/me");
      setStats({ followers: s?.followers || 0, following: s?.following || 0, likes: s?.likes || 0, posts: (s as any)?.posts || 0 });
    } catch (e: any) {
      console.error(e);
      Alert.alert("โหลดข้อมูลไม่สำเร็จ", e?.message || "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSave() {
    setSaving(true);
    try {
      await apiJson("/api/profile/upsert", "POST", { displayName, bio, username, website, location });
      Alert.alert("บันทึกสำเร็จ", "อัปเดตโปรไฟล์เรียบร้อย");
      await load();
    } catch (e: any) {
      console.error(e);
      Alert.alert("บันทึกไม่สำเร็จ", e?.message || "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  }
  

  async function onPickAvatar() {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("ต้องการสิทธิ์เข้าถึงคลังภาพ");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.9 });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      if (!a.uri) return;

      setUploading(true);
      const fd = new FormData();
      fd.append("avatar", { uri: a.uri, name: a.fileName || "avatar.jpg", type: a.mimeType || "image/jpeg" } as any);
      await apiUpload("/api/profile/avatar", fd);
      Alert.alert("อัปโหลดรูปสำเร็จ");
      await load();
    } catch (e: any) {
      console.error(e);
      Alert.alert("อัปโหลดไม่สำเร็จ", e?.message || "เกิดข้อผิดพลาด");
    } finally {
      setUploading(false);
    }
  }

  async function logout() {
    await AsyncStorage.multiRemove(["token", "hasProfile"]);
    router.replace("/login");
  }

  // mock photos (ในอนาคตดึงจาก /api/social/posts/me)
  const demoPhotos = useMemo(() => {
    return new Array(12).fill(0).map((_, i) => ({ id: i + 1, uri: `https://picsum.photos/seed/fit_${i+1}/600/600` }));
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F9FAFB" }}>
        <ActivityIndicator />
        <Text style={{ marginTop: 8, color: "#6B7280" }}>กำลังโหลดโปรไฟล์…</Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#F9FAFB" }} contentContainerStyle={{ paddingBottom: tabH + 24 }}>
      {/* Top bar: username + menu */}
      <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, backgroundColor: "#fff", borderBottomWidth: 1, borderColor: "#E5E7EB", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 18, fontWeight: "800" }}>{username || profile?.displayName || "โปรไฟล์"}</Text>
        <TouchableOpacity onPress={() => setMenuOpen(v => !v)} style={{ padding: 6 }}>
          <Text style={{ fontSize: 18 }}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {/* Header block */}
      <View style={{ backgroundColor: "#fff", borderBottomWidth: 1, borderColor: "#E5E7EB", paddingHorizontal: 16, paddingVertical: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View style={{ width: 94, height: 94, borderRadius: 999, overflow: "hidden", backgroundColor: "#F3F4F6", borderWidth: 1, borderColor: "#E5E7EB" }}>
            {avatarSrc ? <Image source={avatarSrc} style={{ width: "100%", height: "100%" }} /> : <View style={{ flex:1, alignItems:"center", justifyContent:"center" }}><Text style={{ color: "#9CA3AF" }}>No Avatar</Text></View>}
          </View>

          {/* stats: โพสต์ / ผู้ติดตาม / กำลังติดตาม */}
          <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-around" }}>
            <View style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 18, fontWeight: "800" }}>{fmt(stats.posts || demoPhotos.length)}</Text>
              <Text style={{ color: "#6B7280" }}>โพสต์</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 18, fontWeight: "800" }}>{fmt(stats.followers || 0)}</Text>
              <Text style={{ color: "#6B7280" }}>ผู้ติดตาม</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 18, fontWeight: "800" }}>{fmt(stats.following || 0)}</Text>
              <Text style={{ color: "#6B7280" }}>กำลังติดตาม</Text>
            </View>
          </View>
        </View>

        {/* name + bio + website + location */}
        <View style={{ marginTop: 12, gap: 4 }}>
         <Text style={{ fontWeight: "700" }}> {displayName || "ผู้ใช้"} </Text>
          {!!bio && <Text>{bio}</Text>}
          <View style={{ gap: 2 }}>
            {!!location && <Text>📍 {location}</Text>}
            {!!website && (
              <Text style={{ color: colors.primary }} onPress={() => { try { window?.open?.(website.startsWith("http") ? website : `https://${website}`, "_blank"); } catch {} }}> {website}</Text>
            )}
          </View>
        </View>

        {/* action buttons: เหมือน IG 2 ปุ่ม */}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <OutlineButton label="แก้ไขโปรไฟล์" onPress={() => router.push("/profile/edit")} />
          </View>
          <View style={{ flex: 1 }}>
            <OutlineButton label="แชร์แผนออกกำลังกาย" onPress={() => Alert.alert("แชร์แผน", "ฟีเจอร์แชร์แผนจะเชื่อมกับ /api/social/share ในภายหลัง")} />
          </View>
        </View>
      </View>

      {/* tabs selector */}
      <View style={{ backgroundColor: "#fff", borderBottomWidth: 1, borderColor: "#E5E7EB" }}>
        <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
          {(["grid","profile","tagged"] as const).map(key => (
            <TouchableOpacity key={key} onPress={() => setActiveTab(key)} style={{ paddingVertical: 10, borderBottomWidth: activeTab === key ? 2 : 1, borderColor: activeTab === key ? "#111827" : "#E5E7EB", flex: 1, alignItems: "center" }}>
              <Text style={{ fontWeight: activeTab === key ? "800" : "600" }}>{key === "grid" ? "ตาราง" : key === "profile" ? "ฉัน" : "ที่ถูกแท็ก"}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* grid photos */}
      {activeTab === "grid" && (
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {demoPhotos.map(p => (
            <View key={p.id} style={{ width: "33.333%", aspectRatio: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#fff" }}>
              <Image source={{ uri: p.uri }} style={{ width: "100%", height: "100%" }} />
            </View>
          ))}
        </View>
      )}

      {/* Editable Section (เหมือนเดิม) */}
      <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
        {false && (<Section title="แก้ไขโปรไฟล์">
          <View style={{ padding: 14, gap: 12 }}>
            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ชื่อที่แสดง</Text>
              <TextInput value={displayName} onChangeText={setDisplayName} placeholder="เช่น Somying Style" style={{ borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#fff" }} />
            </View>
            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ชื่อผู้ใช้</Text>
              <TextInput value={username} onChangeText={setUsername} placeholder="somying.style" autoCapitalize="none" style={{ borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#fff" }} />
            </View>
            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>เว็บไซต์</Text>
              <TextInput value={website} onChangeText={setWebsite} placeholder="somying-style.com" autoCapitalize="none" style={{ borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#fff" }} />
            </View>
            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ประวัติย่อ (Bio)</Text>
              <TextInput value={bio} onChangeText={setBio} placeholder="✨ Fashion & Lifestyle
📍 Bangkok, Thailand
✉️ ส่งข้อความเพื่อทำงานร่วมกัน" multiline numberOfLines={4} style={{ borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#fff", textAlignVertical: "top" }} />
            </View>
            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ที่ตั้ง</Text>
              <TextInput value={location} onChangeText={setLocation} placeholder="Bangkok, Thailand" style={{ borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#fff" }} />
            </View>
            <SolidButton label={saving ? "กำลังบันทึก…" : "บันทึกโปรไฟล์"} onPress={onSave} disabled={saving} />
          </View>
        </Section>)}
      </View>
      {/* simple dropdown menu */}
      {/* Edit Profile Modal */}

      {menuOpen && (
        <View style={{ position: "absolute", top: 44, right: 10, backgroundColor: "#fff", borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, overflow: "hidden", width: 180 }}>
          {[{ label: "การตั้งค่า", onPress: () => Alert.alert("การตั้งค่า") }, { label: "กิจกรรม", onPress: () => Alert.alert("กิจกรรม") }, { label: "บันทึกแล้ว", onPress: () => Alert.alert("บันทึกแล้ว") }, { label: "ออกจากระบบ", onPress: logout }].map((m, i) => (
            <TouchableOpacity key={i} onPress={() => { setMenuOpen(false); m.onPress(); }} style={{ paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: i === 3 ? 0 : 1, borderColor: "#F3F4F6" }}>
              <Text style={{ fontWeight: m.label === "ออกจากระบบ" ? "800" : "600", color: m.label === "ออกจากระบบ" ? "#DC2626" : "#111827" }}>{m.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
