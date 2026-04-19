import { getProfile, login, register } from "@/utils/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";

export default function Login() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim() || !password.trim()) {
      Alert.alert("กรุณากรอกข้อมูลให้ครบ");
      return;
    }
    setLoading(true);
    try {
      const res =
        mode === "login"
          ? await login(email.trim(), password)
          : await register(email.trim(), password, displayName.trim() || undefined);

      await AsyncStorage.setItem("token", res.token);

      // เช็คว่ามีโปรไฟล์แล้วหรือยัง
      try {
        await getProfile();
        await AsyncStorage.setItem("hasProfile", "1");
        router.replace("/(tabs)");
      } catch {
        router.replace("/onboarding");
      }
    } catch (e: any) {
      Alert.alert("เกิดข้อผิดพลาด", e?.message || "ไม่สามารถเชื่อมต่อได้");
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    backgroundColor: "#F9FAFB",
    color: "#111827",
  } as const;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#fff" }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={{ flex: 1, padding: 24, justifyContent: "center", gap: 16 }}>
        {/* Header */}
        <View style={{ marginBottom: 8 }}>
          <Text style={{ fontSize: 28, fontWeight: "900", color: "#111827" }}>
            {mode === "login" ? "เข้าสู่ระบบ 👋" : "สมัครสมาชิก ✨"}
          </Text>
          <Text style={{ color: "#6B7280", marginTop: 6, fontSize: 15 }}>
            {mode === "login"
              ? "ยินดีต้อนรับกลับมา!"
              : "สร้างบัญชีใหม่เพื่อเริ่มต้น"}
          </Text>
        </View>

        {/* Fields */}
        {mode === "register" && (
          <TextInput
            placeholder="ชื่อที่แสดง (ไม่บังคับ)"
            value={displayName}
            onChangeText={setDisplayName}
            style={inputStyle}
            placeholderTextColor="#9CA3AF"
          />
        )}
        <TextInput
          placeholder="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={inputStyle}
          placeholderTextColor="#9CA3AF"
          autoCorrect={false}
        />
        <TextInput
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          style={inputStyle}
          placeholderTextColor="#9CA3AF"
        />

        {/* Submit */}
        <TouchableOpacity
          onPress={submit}
          disabled={loading}
          style={{
            backgroundColor: loading ? "#6B7280" : "#111827",
            padding: 16,
            borderRadius: 14,
            alignItems: "center",
            marginTop: 4,
          }}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16 }}>
              {mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
            </Text>
          )}
        </TouchableOpacity>

        {/* Switch mode */}
        <TouchableOpacity onPress={() => setMode(mode === "login" ? "register" : "login")}>
          <Text style={{ color: "#2563EB", textAlign: "center", marginTop: 4, fontSize: 15 }}>
            {mode === "login"
              ? "ยังไม่มีบัญชี? สมัครสมาชิก"
              : "มีบัญชีอยู่แล้ว? เข้าสู่ระบบ"}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
