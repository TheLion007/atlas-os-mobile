import { router } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import app from "../../app.json";
import { phoneLanguage, t } from "../i18n";
import { forgetPairing, usePairing } from "../pairing/store";
import { ACCENT, useColors } from "../theme";

/** Home: either "no PC paired" with the way to pair, or the paired PC. */
export default function Home() {
  const c = useColors();
  const { loaded, pairing } = usePairing();
  const date = (iso: string) =>
    new Intl.DateTimeFormat(phoneLanguage(), { dateStyle: "long" }).format(new Date(iso));

  const forget = () => {
    if (!pairing) return;
    Alert.alert(t("forgetTitle", { pc: pairing.pcName }), t("forgetBody"), [
      { text: t("cancel"), style: "cancel" },
      { text: t("forget"), style: "destructive", onPress: () => void forgetPairing() },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={[styles.screen, { backgroundColor: c.bg }]}>
      <Text style={[styles.title, { color: c.fg }]}>Atlas OS</Text>
      <Text style={[styles.tagline, { color: c.muted }]}>{t("tagline")}</Text>
      {loaded && !pairing && (
        <View style={[styles.card, { backgroundColor: c.card }]}>
          <View style={[styles.dot, { backgroundColor: c.muted }]} />
          <Text style={[styles.cardTitle, { color: c.fg }]}>{t("notPaired")}</Text>
          <Text style={[styles.cardText, { color: c.muted }]}>{t("notPairedHint")}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/scan")}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>{t("scanButton")}</Text>
          </Pressable>
        </View>
      )}
      {pairing && (
        <View style={[styles.card, { backgroundColor: c.card }]}>
          <View style={[styles.dot, { backgroundColor: ACCENT }]} />
          <Text style={[styles.cardTitle, { color: c.fg }]}>
            {t("pairedWith", { pc: pairing.pcName })}
          </Text>
          <Text style={[styles.cardText, { color: c.muted }]}>
            {t("pairedOn", { date: date(pairing.pairedAt) })}
          </Text>
          <Text style={[styles.cardText, { color: c.muted }]}>
            {t("addresses", { hosts: `${pairing.hosts[0]}:${pairing.port}` })}
          </Text>
          <Text style={[styles.cardText, { color: c.muted }]}>{t("syncSoon")}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={forget}
            style={({ pressed }) => [styles.secondary, { borderColor: c.border }, pressed && styles.pressed]}
          >
            <Text style={[styles.secondaryText, { color: c.danger }]}>{t("forget")}</Text>
          </Pressable>
        </View>
      )}
      <Text style={[styles.version, { color: c.muted }]}>
        {t("version", { v: app.expo.version })}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, padding: 24, justifyContent: "center", gap: 12 },
  title: { fontSize: 34, fontWeight: "800", letterSpacing: -1 },
  tagline: { fontSize: 15, marginBottom: 12 },
  card: { borderRadius: 20, padding: 18, gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  cardTitle: { fontSize: 17, fontWeight: "700" },
  cardText: { fontSize: 14, lineHeight: 20 },
  primary: { marginTop: 8, backgroundColor: ACCENT, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  primaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  secondary: { marginTop: 8, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  secondaryText: { fontSize: 14, fontWeight: "600" },
  pressed: { opacity: 0.7 },
  version: { fontSize: 12, marginTop: 12, textAlign: "center" },
});
