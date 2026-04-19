// app/profile/edit.tsx
import { colors, radius } from "@/theme";
import { apiGet, apiJson, apiUpload } from "@/utils/api";
import * as ImagePicker from "expo-image-picker";
import { Stack, router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Image, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";

type ProfileMe = {
  id: number;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  username?: string | null;
  website?: string | null;
  location?: string | null;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827" }}>{title}</Text>
      <View style={{ borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.lg, backgroundColor: "#fff" }}>
        {children}
      </View>
    </View>
  );
}


export default function EditProfileScreen() {
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [website, setWebsite] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const avatarSrc = useMemo(() => (avatarUrl ? { uri: avatarUrl } as const : null), [avatarUrl]);

  const load = useCallback(async () => {
  const p = await apiGet<ProfileMe & { avatar_url?: string | null }>("/api/profile/me");


  setDisplayName(p?.displayName || "");
  setUsername(p?.username || "");
  setWebsite(p?.website || "");
  setBio(p?.bio || "");
  setLocation(p?.location || "");

  // ✅ เติม BASE + รองรับทั้ง avatarUrl / avatar_url
  const BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || "http://nindam.sytes.net:3027").replace(/\/+$/, "");
  const rawAvatar = (p as any)?.avatarUrl ?? (p as any)?.avatar_url ?? null;
  const fullAvatar = rawAvatar
    ? (/^https?:\/\//i.test(rawAvatar) ? rawAvatar : `${BASE}${rawAvatar}`)
    : null;
  setAvatarUrl(fullAvatar);  // ← ใช้ full URL เสมอ
}, []);


  useEffect(() => {
    load();
  }, [load]);

  async function onSave() {
    setSaving(true);
    try {
      await apiJson("/api/profile/upsert", "POST", {
        displayName,
        username,
        website,
        bio,
        location,
      });
      Alert.alert("บันทึกสำเร็จ");
      router.back();
    } catch (e: any) {
      Alert.alert("บันทึกไม่สำเร็จ", e?.message || "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  }



async function onPickAvatar() {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== "granted" && Platform.OS !== "web") {
    return Alert.alert("ต้องการสิทธิ์เข้าถึงคลังภาพ");
  }

  const res = await ImagePicker.launchImageLibraryAsync({
  mediaTypes: (ImagePicker as any).MediaType?.Images
    ?? ImagePicker.MediaTypeOptions.Images, // fallback เวอร์ชันเก่า
  quality: 0.9,
  allowsEditing: true,
});

  if (!res || res.canceled || !res.assets?.length) return;

  const a = res.assets[0];
  if (!a?.uri) return;

  setUploading(true);
  try {
    const name = a.fileName || "avatar.jpg";
    const type =
      a.mimeType ||
      (name.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg");

    const fd = new FormData();

    if (Platform.OS === "web") {
      // ⭐ สำคัญ: บนเว็บต้องแปลง URI → Blob ก่อน ถึงจะเป็นไฟล์จริง
      const blob = await (await fetch(a.uri)).blob();
      fd.append("avatar", blob, name);
    } else {
      // iOS/Android: ใช้รูปแบบ RN file object ได้
      // @ts-ignore React Native FormData file
      fd.append("avatar", { uri: a.uri, name, type });
    }

    await apiUpload("/api/profile/avatar", fd);
    await load(); // รีเฟรชข้อมูล เพื่อดึง avatarUrl ใหม่
    Alert.alert("อัปโหลดรูปสำเร็จ");
  } catch (e: any) {
    // แนะนำให้ log response ด้วยถ้ายังเจอ 400
    console.error(e);
    Alert.alert("อัปโหลดไม่สำเร็จ", e?.message || "เกิดข้อผิดพลาด");
  } finally {
    setUploading(false);
  }
}

  

  return (
    <>
      <Stack.Screen
        options={{
          title: "แก้ไขโปรไฟล์",
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={{ paddingHorizontal: 8 }}>
              <Text style={{ fontWeight: "700" }}>ยกเลิก</Text>
            </TouchableOpacity>
          ),
          headerRight: () => (
            <TouchableOpacity
              onPress={onSave}
              disabled={saving}
              style={{ paddingHorizontal: 8, opacity: saving ? 0.6 : 1 }}
            >
              <Text style={{ fontWeight: "700", color: colors.primary }}>
                {saving ? "กำลังบันทึก…" : "เสร็จสิ้น"}
              </Text>
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        {/* Avatar + Change button */}
        <View style={{ alignItems: "center", gap: 10 }}>
          <View
            style={{
              width: 96,
              height: 96,
              borderRadius: 999,
              overflow: "hidden",
              backgroundColor: "#F3F4F6",
              borderWidth: 1,
              borderColor: "#E5E7EB",
            }}
          >
            {avatarSrc ? (
              <Image source={avatarSrc} style={{ width: "100%", height: "100%" }} />
            ) : (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#9CA3AF" }}>No Avatar</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={onPickAvatar}
            style={{ borderWidth: 1, borderColor: "#D1D5DB", paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.lg }}
          >
            <Text style={{ fontWeight: "700" }}>
              {uploading ? "กำลังอัปโหลด…" : "เปลี่ยนรูปโปรไฟล์"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Form */}
        <Section title="ข้อมูลโปรไฟล์">
          <View style={{ padding: 14, gap: 12 }}>
            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ชื่อ</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Somying สไตล์ดี"
                style={{
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: radius.lg,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  backgroundColor: "#fff",
                }}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ชื่อผู้ใช้</Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                placeholder="somying.style"
                style={{
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: radius.lg,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  backgroundColor: "#fff",
                }}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>เว็บไซต์</Text>
              <TextInput
                value={website}
                onChangeText={setWebsite}
                autoCapitalize="none"
                placeholder="somying-style.com"
                style={{
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: radius.lg,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  backgroundColor: "#fff",
                }}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ประวัติย่อ (Bio)</Text>
              <TextInput
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={4}
                placeholder={"✨ Fashion & Lifestyle\n📍 Bangkok, Thailand\n✉️ ส่งข้อความเพื่อทำงานร่วมกัน"}
                style={{
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: radius.lg,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  backgroundColor: "#fff",
                  textAlignVertical: "top",
                }}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ color: "#374151", fontWeight: "600" }}>ที่ตั้ง</Text>
              <TextInput
                value={location}
                onChangeText={setLocation}
                placeholder="Bangkok, Thailand"
                style={{
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: radius.lg,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  backgroundColor: "#fff",
                }}
              />
            </View>
          </View>
        </Section>
      </ScrollView>
    </>
  );
}
