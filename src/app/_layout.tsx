import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ScrollView, Text } from "react-native";
import { t } from "../i18n";
import { loadPairing } from "../pairing/store";
import { colors, fonts, useAtlasFonts } from "../theme";
import { Button } from "../ui/kit";

// The splash screen stays up until the fonts are ready, so the first picture is the right one.
void SplashScreen.preventAutoHideAsync();

/** Shown by expo-router when a screen fails, so the app never just closes or stays blank. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 28, gap: 14 }}>
      <Text style={{ fontFamily: fonts.title, fontSize: 24, color: colors.fg }}>{t("crashTitle")}</Text>
      <Text style={{ fontSize: 14, lineHeight: 21, color: colors.muted }}>{t("crashBody")}</Text>
      <Text selectable style={{ fontSize: 12, color: colors.faint }}>{String(error.message)}</Text>
      <Button label={t("retry")} onPress={() => void retry()} />
    </ScrollView>
  );
}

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
