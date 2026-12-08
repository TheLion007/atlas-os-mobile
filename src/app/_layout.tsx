import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { t } from "../i18n";
import { loadPairing } from "../pairing/store";
import { useColors } from "../theme";

export default function Layout() {
  const c = useColors();
  useEffect(() => {
    void loadPairing();
  }, []);
  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.fg,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ title: t("scanTitle") }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}
