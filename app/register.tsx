import { register } from "@/utils/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const router = useRouter();

  const handleRegister = async () => {
    try {
      if (!email || !password || !displayName) {
        Alert.alert("กรุณากรอกข้อมูลให้ครบ");
        return;
      }

      const res = await register(email, password, displayName);

      if (res?.token) {
        await AsyncStorage.setItem("token", res.token);
        Alert.alert("สมัครสมาชิกสำเร็จ 🎉");
        router.replace("/onboarding"); // ✅ ไปหน้ากรอกข้อมูลผู้ใช้ต่อทันที
      } else {
        Alert.alert("สมัครไม่สำเร็จ", res?.error || "ไม่สามารถสมัครสมาชิกได้");
      }
    } catch (e: any) {
      Alert.alert("เกิดข้อผิดพลาด", e.message || "สมัครสมาชิกไม่สำเร็จ");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>สมัครสมาชิก</Text>

      <TextInput
        placeholder="ชื่อที่แสดง"
        style={styles.input}
        value={displayName}
        onChangeText={setDisplayName}
      />
      <TextInput
        placeholder="อีเมล"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <TextInput
        placeholder="รหัสผ่าน"
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity style={styles.button} onPress={handleRegister}>
        <Text style={styles.buttonText}>สมัครสมาชิก</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.replace("/login")}>
        <Text style={styles.link}>มีบัญชีแล้ว? เข้าสู่ระบบ</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "#fff" },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 20, textAlign: "center" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, marginBottom: 12 },
  button: { backgroundColor: "#007AFF", padding: 15, borderRadius: 8, alignItems: "center" },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  link: { color: "#007AFF", marginTop: 15, textAlign: "center" },
});
