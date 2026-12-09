import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { loadPairing } from "../pairing/store";
import { colors, useAtlasFonts } from "../theme";

export default function Layout() {
  const fontsReady = useAtlasFonts();
  useEffect(() => {
    void loadPairing();
  }, []);
  if (!fontsReady) return null;
  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: "fade",
        }}
      />
      <StatusBar style="light" />
    </>
  );
}
