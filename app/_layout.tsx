import { Stack } from "expo-router";
export default function Root() {
  return (
    <Stack screenOptions={{ headerShown:false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="onboarding/index" />
      <Stack.Screen name="onboarding/success" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
