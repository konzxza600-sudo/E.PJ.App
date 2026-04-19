import { colors, radius } from "@/theme";
import { ping, upsertProfile } from "@/utils/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";

function Chip({ label, active, onPress }:{label:string;active?:boolean;onPress?:()=>void}) {
  return (
    <TouchableOpacity onPress={onPress}
      style={{ borderWidth:1, borderColor:active?"#111827":"#E5E7EB", backgroundColor:active?"#111827":"#fff",
               paddingHorizontal:12, paddingVertical:8, borderRadius: radius.md, marginRight:8, marginBottom:8 }}>
      <Text style={{ color:active?"#fff":colors.text, fontWeight:"600" }}>{label}</Text>
    </TouchableOpacity>
  );
}
function MultiChips({ options, values, onChange }:{options:string[];values:string[];onChange:(v:string[])=>void}){
  return (
    <View style={{ flexDirection:"row", flexWrap:"wrap", marginTop:8 }}>
      {options.map(op=>{
        const active = values.includes(op);
        return <Chip key={op} label={op} active={active} onPress={()=>active?onChange(values.filter(v=>v!==op)):onChange([...values, op])} />;
      })}
    </View>
  );
}
const mapGender:any = { "ชาย":"male", "หญิง":"female", "อื่น ๆ":"other" };
const mapGoal:any = { "ลดน้ำหนัก":"lose_weight", "เพิ่มกล้ามเนื้อ":"build_muscle", "ฟิต & เฟิร์ม":"fit_firm", "ออกกำลังเพื่อสุขภาพ":"healthy" };
const mapFitness:any = { "Beginner":"beginner", "Intermediate":"intermediate", "Advanced":"advanced" };
const mapFreq:any = { "2–3 วัน/สัปดาห์":"2-3", "4–5 วัน/สัปดาห์":"4-5", "ทุกวัน":"daily" };
const mapGear:any = { "ไม่มี (ออกกำลังกายด้วยน้ำหนักตัว)":"none", "มีดัมเบล / ยางยืด":"dumbbell,band", "ฟิตเนสครบชุด":"full_gym" };
const mapTime:any = { "เช้า":"morning", "เย็น":"evening" };

export default function Onboarding() {
  const router = useRouter();

  const [name,setName] = useState("");
  const [birthdate,setBirthdate] = useState("");
  const [heightCm,setHeightCm] = useState("");
  const [weightNow,setWeightNow] = useState("");
  const [weightTarget,setWeightTarget] = useState("");
  const [notes,setNotes] = useState("");
  const [timePref,setTimePref] = useState<string|null>(null);
  const [gender,setGender] = useState<string|null>(null);
  const [goal,setGoal] = useState<string|null>(null);
  const [fitness,setFitness] = useState<string|null>(null);
  const [frequency,setFrequency] = useState<string|null>(null);
  const [gears,setGears] = useState<string[]>([]);
  const [focusZones,setFocusZones] = useState<string[]>([]);

  const genderOps = ["ชาย","หญิง","อื่น ๆ"];
  const goalOps = ["ลดน้ำหนัก","เพิ่มกล้ามเนื้อ","ฟิต & เฟิร์ม","ออกกำลังเพื่อสุขภาพ"];
  const fitnessOps = ["Beginner","Intermediate","Advanced"];
  const freqOps = ["2–3 วัน/สัปดาห์","4–5 วัน/สัปดาห์","ทุกวัน"];
  const gearOps = ["ไม่มี (ออกกำลังกายด้วยน้ำหนักตัว)","มีดัมเบล / ยางยืด","ฟิตเนสครบชุด"];
  const zonesOps = ["แขน","ขา","หน้าท้อง","หลัง","อก","ไหล่"];
  const timeOps = ["เช้า","เย็น"];

  const payload = useMemo(()=>({
    name: name.trim() || undefined,
    gender: gender ? mapGender[gender] : undefined,
    birthdate: birthdate || undefined,
    heightCm: heightCm ? Number(heightCm) : undefined,
    weightNowKg: weightNow ? Number(weightNow) : undefined,
    targetWeightKg: weightTarget ? Number(weightTarget) : undefined,
    goal: goal ? mapGoal[goal] : undefined,
    fitnessLevel: fitness ? mapFitness[fitness] : undefined,
    frequency: frequency ? mapFreq[frequency] : undefined,
    equipment: gears.map(g=>mapGear[g] ?? g).join(",") || undefined,
    focusZones,
    timePref: timePref ? mapTime[timePref] : undefined,
    medicalNotes: notes.trim() || undefined
  }),[name,gender,birthdate,heightCm,weightNow,weightTarget,goal,fitness,frequency,gears,focusZones,timePref,notes]);

  const validate = () => {
    if(!payload.name) return "กรุณากรอกชื่อ";
    if(!payload.gender) return "เลือกเพศ";
    if(!payload.goal) return "เลือกเป้าหมายการออกกำลังกาย";
    if(!payload.fitnessLevel) return "เลือกระดับความฟิต";
    if(!payload.frequency) return "เลือกความถี่ที่อยากออกกำลังกาย";
    return null;
  };

  const submit = async () => {
    const msg = validate();
    if (msg) return Alert.alert("ข้อมูลไม่ครบ", msg);
    try{
      await ping();
      await upsertProfile(payload);
      await AsyncStorage.setItem("hasProfile","1");
      router.replace({ pathname:"/onboarding/success", params:{ name: payload.name || "" } });
    }catch(e:any){
      Alert.alert("บันทึกไม่สำเร็จ", e?.message || "เกิดข้อผิดพลาด");
    }
  };

  return (
    
    <ScrollView style={{ flex:1, backgroundColor:"#F6F7FB" }} contentContainerStyle={{ paddingBottom:32 }}>
      <Stack.Screen options={{ title:"ตั้งค่าโปรไฟล์", headerBackVisible:false }} />
      <View style={{ paddingHorizontal:16, paddingTop:18 }}>
        <Text style={{ fontSize:22, fontWeight:"800", color:"#111827" }}>ตั้งค่าโปรไฟล์เบื้องต้น</Text>
        <Text style={{ color:"#6B7280", marginTop:6 }}>กรอกข้อมูลเพื่อสร้างตารางฝึกที่เหมาะกับคุณ</Text>
      </View>

      {/* กล่องข้อมูลส่วนตัว */}
      <View style={{ marginTop:14, backgroundColor:"#fff", borderRadius: radius.lg, marginHorizontal:16, padding:14, borderWidth:1, borderColor:"#E5E7EB" }}>
        <Text style={{ fontWeight:"700", fontSize:16 }}>ข้อมูลส่วนตัว</Text>
        <TextInput placeholder="ชื่อ-นามสกุล" value={name} onChangeText={setName}
          style={{ marginTop:10, borderWidth:1, borderColor:"#E5E7EB", borderRadius: radius.md, padding:10 }} />
        <TextInput placeholder="วันเกิด (YYYY-MM-DD)" value={birthdate} onChangeText={setBirthdate}
          style={{ marginTop:10, borderWidth:1, borderColor:"#E5E7EB", borderRadius: radius.md, padding:10 }} />
        <View style={{ flexDirection:"row", gap:12, marginTop:10 }}>
          <TextInput placeholder="ส่วนสูง (ซม.)" keyboardType="numeric" value={heightCm} onChangeText={setHeightCm}
            style={{ flex:1, borderWidth:1, borderColor:"#E5E7EB", borderRadius: radius.md, padding:10 }} />
          <TextInput placeholder="น้ำหนักปัจจุบัน (กก.)" keyboardType="numeric" value={weightNow} onChangeText={setWeightNow}
            style={{ flex:1, borderWidth:1, borderColor:"#E5E7EB", borderRadius: radius.md, padding:10 }} />
        </View>
        <TextInput placeholder="น้ำหนักเป้าหมาย (อยากลด/เพิ่มกี่กิโล)" keyboardType="numeric" value={weightTarget} onChangeText={setWeightTarget}
          style={{ marginTop:10, borderWidth:1, borderColor:"#E5E7EB", borderRadius: radius.md, padding:10 }} />

        <Text style={{ marginTop:12, color:"#6B7280" }}>เพศ</Text>
        <View style={{ flexDirection:"row", flexWrap:"wrap", marginTop:8 }}>
          {["ชาย","หญิง","อื่น ๆ"].map(g=><Chip key={g} label={g} active={gender===g} onPress={()=>setGender(g)} />)}
        </View>
      </View>

      {/* เป้าหมาย/ระดับ/ความถี่ */}
      <View style={{ marginTop:12, backgroundColor:"#fff", borderRadius: radius.lg, marginHorizontal:16, padding:14, borderWidth:1, borderColor:"#E5E7EB" }}>
        <Text style={{ fontWeight:"700", fontSize:16 }}>เป้าหมายการออกกำลังกาย</Text>
        <View style={{ flexDirection:"row", flexWrap:"wrap", marginTop:8 }}>
          {goalOps.map(g=><Chip key={g} label={g} active={goal===g} onPress={()=>setGoal(g)} />)}
        </View>

        <Text style={{ fontWeight:"700", fontSize:16, marginTop:14 }}>ระดับความฟิต</Text>
        <View style={{ flexDirection:"row", flexWrap:"wrap", marginTop:8 }}>
          {fitnessOps.map(g=><Chip key={g} label={g} active={fitness===g} onPress={()=>setFitness(g)} />)}
        </View>

        <Text style={{ fontWeight:"700", fontSize:16, marginTop:14 }}>ความถี่ที่อยากออกกำลังกาย</Text>
        <View style={{ flexDirection:"row", flexWrap:"wrap", marginTop:8 }}>
          {freqOps.map(g=><Chip key={g} label={g} active={frequency===g} onPress={()=>setFrequency(g)} />)}
        </View>
      </View>

      {/* อุปกรณ์/โซน/เวลา/โรคประจำตัว */}
      <View style={{ marginTop:12, backgroundColor:"#fff", borderRadius: radius.lg, marginHorizontal:16, padding:14, borderWidth:1, borderColor:"#E5E7EB" }}>
        <Text style={{ fontWeight:"700", fontSize:16 }}>อุปกรณ์ที่มี</Text>
        <MultiChips options={gearOps} values={gears} onChange={setGears} />

        <Text style={{ fontWeight:"700", fontSize:16, marginTop:14 }}>โซนที่อยากโฟกัส</Text>
        <MultiChips options={zonesOps} values={focusZones} onChange={setFocusZones} />

        <Text style={{ fontWeight:"700", fontSize:16, marginTop:14 }}>เวลาที่สะดวก</Text>
        <View style={{ flexDirection:"row", flexWrap:"wrap", marginTop:8 }}>
          {timeOps.map(g=><Chip key={g} label={g} active={timePref===g} onPress={()=>setTimePref(g)} />)}
        </View>

        <Text style={{ fontWeight:"700", fontSize:16, marginTop:14 }}>โรคประจำตัว/บาดเจ็บ</Text>
        <TextInput placeholder="ระบุถ้ามี (เว้นว่างได้)" value={notes} onChangeText={setNotes} multiline
          style={{ marginTop:8, borderWidth:1, borderColor:"#E5E7EB", borderRadius: radius.md, padding:10, minHeight:80 }} />
      </View>

      <View style={{ marginHorizontal:16, marginTop:16 }}>
        <TouchableOpacity onPress={submit}
          style={{ backgroundColor:"#111827", paddingVertical:14, borderRadius: radius.lg, alignItems:"center" }}>
          <Text style={{ color:"#fff", fontWeight:"800" }}>บันทึกและเริ่มใช้งาน</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
