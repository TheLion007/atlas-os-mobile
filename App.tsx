import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View, useColorScheme } from "react-native";
import app from "./app.json";
import { t } from "./src/i18n";

/** Atlas OS's accent and surfaces, so the phone feels like the PC app. */
const ACCENT = "#5B6CF0";
const THEMES = {
  light: { bg: "#F4F6FA", card: "#FFFFFF", fg: "#14161C", muted: "#5E6472" },
  dark: { bg: "#121419", card: "#1C1F27", fg: "#EEF0F5", muted: "#9AA0AE" },
};

/**
 * Step M1: the app installs and opens. Pairing (M2), sync (M3) and the offline plan (M4) come
 * next; until then the screen says plainly that no PC is paired.
 */
export default function App() {
  const c = THEMES[useColorScheme() === "dark" ? "dark" : "light"];
  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <Text style={[styles.title, { color: c.fg }]}>Atlas OS</Text>
      <Text style={[styles.tagline, { color: c.muted }]}>{t("tagline")}</Text>
      <View style={[styles.card, { backgroundColor: c.card }]}>
        <View style={styles.dot} />
        <Text style={[styles.cardTitle, { color: c.fg }]}>{t("notPaired")}</Text>
        <Text style={[styles.cardText, { color: c.muted }]}>{t("notPairedHint")}</Text>
      </View>
      <Text style={[styles.version, { color: c.muted }]}>
        {t("version", { v: app.expo.version })}
      </Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, justifyContent: "center", gap: 12 },
  title: { fontSize: 34, fontWeight: "800", letterSpacing: -1 },
  tagline: { fontSize: 15, marginBottom: 12 },
  card: { borderRadius: 20, padding: 18, gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: ACCENT },
  cardTitle: { fontSize: 17, fontWeight: "700" },
  cardText: { fontSize: 14, lineHeight: 20 },
  version: { fontSize: 12, marginTop: 12, textAlign: "center" },
});
