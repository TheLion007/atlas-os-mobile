import { router } from "expo-router";
import * as Crypto from "expo-crypto";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import app from "../../app.json";
import { t } from "../i18n";
import { Mascot } from "../mascot/Mascot";
import { forgetPairing, usePairing } from "../pairing/store";
import { checkPc, type PcStatus } from "../protocol/hello";
import { colors, fonts } from "../theme";
import { ErrorBanner } from "../ui/ErrorBanner";
import { Body, Button, Caption, Title } from "../ui/kit";
import { Tabs, type TabId } from "../ui/Tabs";

/**
 * Home. Not paired: Pip's welcome (design 1e). Paired: the three tabs of the design, each with its
 * structure only — no plan, no date, no figure — until the plan sync (M3) exists.
 */
export default function Home() {
  const { loaded, pairing } = usePairing();
  const [tab, setTab] = useState<TabId>("today");
  // What the PC says about this phone. null while we do not know: never shown as "connected".
  const [pc, setPc] = useState<PcStatus | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!pairing) return;
    let alive = true;
    setPc(null);
    void checkPc(pairing, {
      fetch: (url, init) => fetch(url, init),
      now: Date.now,
      randomBytes: (n) => Crypto.getRandomBytes(n),
    }).then((s) => alive && setPc(s));
    return () => {
      alive = false;
    };
  }, [pairing, attempt]);
  if (!loaded) return <View style={s.fill} />;
  if (!pairing) return <Welcome />;

  const forget = () =>
    Alert.alert(t("forgetTitle", { pc: pairing.pcName }), t("forgetBody"), [
      { text: t("cancel"), style: "cancel" },
      { text: t("forget"), style: "destructive", onPress: () => void forgetPairing() },
    ]);

  return (
    <SafeAreaView style={s.fill}>
      <ScrollView contentContainerStyle={s.page}>
        <Caption>{pairing.pcName}</Caption>
        {pc === "not_recognised" && (
          <View style={s.banner}>
            <ErrorBanner kind="revoked" />
            <Button label={t("repair")} onPress={() => router.push("/scan")} />
          </View>
        )}
        {pc === "unreachable" && (
          <View style={s.banner}>
            <ErrorBanner kind="unreachable" />
            <Button label={t("retry")} kind="secondary" onPress={() => setAttempt((n) => n + 1)} />
          </View>
        )}
        {tab === "today" && <Title>{t("tabToday")}</Title>}
        {tab === "next" && <Title>{t("tabNext")}</Title>}
        {tab === "settings" && <Title>{t("tabSettings")}</Title>}
        {tab !== "settings" ? (
          <View style={s.empty}>
            <Mascot state="nap" size={120} />
            <Body center>{t("waitingData")}</Body>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <Button label={t("forget")} kind="secondary" onPress={forget} />
            <Text style={s.version}>{t("version", { v: app.expo.version })}</Text>
          </View>
        )}
      </ScrollView>
      <Tabs value={tab} onChange={setTab} />
    </SafeAreaView>
  );
}

function Welcome() {
  const path = t("settingsPhone");
  return (
    <SafeAreaView style={s.fill}>
      <ScrollView contentContainerStyle={s.welcome}>
        <View style={s.hero}>
          <Mascot state="idle" size={168} />
          <Text style={s.welcomeTitle}>{t("welcomeTitle")}</Text>
          <Text style={s.welcomeBody}>{t("welcomeBody")}</Text>
          <View style={s.note}>
            <Text style={s.noteCaption}>{t("onPcCaption")}</Text>
            <Text style={s.noteBody}>
              {t("onPcBody", { path: "\u0000", action: "\u0001" })
                .split(/(\u0000|\u0001)/)
                .map((part, i) =>
                  part === "\u0000" ? (
                    <Text key={i} style={s.strong}>{path}</Text>
                  ) : part === "\u0001" ? (
                    <Text key={i} style={s.strong}>{t("showQr")}</Text>
                  ) : (
                    part
                  ),
                )}
            </Text>
          </View>
        </View>
        <View style={s.actions}>
          <Button label={t("scanButton")} onPress={() => router.push("/scan")} />
          <Button label={t("manualButton")} kind="secondary" onPress={() => router.push("/manual")} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 24, gap: 14, flexGrow: 1 },
  banner: { gap: 12 },
  empty: { alignItems: "center", gap: 14, paddingTop: 40 },
  version: { fontFamily: fonts.mono, fontSize: 12, color: colors.faint, textAlign: "center" },
  welcome: { flexGrow: 1, padding: 24, paddingBottom: 28 },
  hero: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 20 },
  welcomeTitle: { fontFamily: fonts.title, fontSize: 30, lineHeight: 35, letterSpacing: -0.6, color: colors.fg, marginTop: 26, marginBottom: 12, textAlign: "center" },
  welcomeBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: colors.muted, maxWidth: 300, textAlign: "center" },
  note: { marginTop: 28, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, maxWidth: 320 },
  noteCaption: { fontFamily: fonts.monoMedium, fontSize: 11, letterSpacing: 0.9, textTransform: "uppercase", color: colors.faint, marginBottom: 8 },
  noteBody: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20, color: colors.muted },
  strong: { color: colors.fg },
  actions: { gap: 10, marginTop: 24 },
});
