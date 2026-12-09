import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { loadPairing } from "../pairing/store";
import { colors, useAtlasFonts } from "../theme";

// The splash screen stays up until the fonts are ready, so the first picture is the right one.
void SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const fontsReady = useAtlasFonts();
  useEffect(() => {
    void loadPairing();
  }, []);
  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync();
  }, [fontsReady]);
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
