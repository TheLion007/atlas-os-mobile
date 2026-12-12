import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { phoneLanguage, t } from "../i18n";
import { Mascot } from "../mascot/Mascot";
import { usePairing } from "../pairing/store";
import { dayKey, shortDate } from "../plan/format";
import { belongsTo } from "../sync/core";
import { sync, useSync } from "../sync/store";
import { useAutoSync } from "../sync/useAutoSync";
import { useAutoUpdateCheck, useUpdate } from "../update/store";
import { colors, fonts, radius } from "../theme";
import { Body, Button, Glow, Title } from "../ui/kit";
import { Settings } from "../ui/Settings";
import { SyncBanner } from "../ui/SyncBanner";
import { Tabs, type TabId } from "../ui/Tabs";
import { Today } from "../ui/Today";
import { Timer } from "../ui/Timer";
import { setMode, setTarget } from "../timer/state";
import { act } from "../timer/store";
import { Upcoming } from "../ui/Upcoming";

/** The time, refreshed often enough for "12 min ago" and for the day to change. */
function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** A short fade when the tab changes. */
function FadeIn({ children }: { children: React.ReactNode }) {
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [opacity]);
  return <Animated.View style={[s.content, { opacity }]}>{children}</Animated.View>;
}

/** "copie de 07:12", with the date when it is not from today. */
const copyLabel = (ms: number, now: number) => {
  const d = new Date(ms);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return dayKey(d) === dayKey(new Date(now))
    ? t("copyFrom", { time })
    : t("copyFromDay", { date: shortDate(dayKey(d), phoneLanguage()), time });
};

/** Home. Not paired: Pip's welcome (design 1e). Paired: the three tabs of the design. */
export default function Home() {
  const { loaded, pairing } = usePairing();
  const [tab, setTab] = useState<TabId>("today");
  const { copy: stored, status, syncing, loaded: planLoaded } = useSync();
  useAutoUpdateCheck();
  const update = useUpdate();
  useAutoSync(loaded ? (pairing?.device ?? null) : undefined);
  const ticking = useNow();
  // Pulling the plan down syncs; the spinner only shows for a sync asked that way.
  const [pulled, setPulled] = useState(false);
  const refresh = () => {
    setPulled(true);
    void sync().finally(() => setPulled(false));
  };
  if (!loaded) return <View style={s.fill} />;
  if (!pairing) return <Welcome />;

  const copy = stored && belongsTo(stored, pairing) ? stored : null;
  // A sync just finished: do not wait for the next tick to say "just now".
  const now = Math.max(ticking, copy?.syncedAt ?? 0);
  const offline = status !== null && status !== "ok";

  return (
    <SafeAreaView style={s.fill}>
      {/* A new list per tab: each starts from the top. */}
      <ScrollView
        key={tab}
        contentContainerStyle={s.page}
        refreshControl={tab === "settings" ? undefined : <RefreshControl refreshing={pulled} onRefresh={refresh} colors={[colors.accentText]} progressBackgroundColor={colors.raised} />}
      >
        <FadeIn>
        {tab !== "settings" && (update.status === "available" || update.status === "ready") && (
          <View accessibilityRole="alert" style={s.update}>
            <Text style={s.updateText}>{t("updateAvailable")}</Text>
            <Button label={t("see")} kind="secondary" onPress={() => setTab("settings")} />
          </View>
        )}
        {tab === "timer" ? (
          <Timer bundle={copy?.bundle ?? null} />
        ) : tab === "settings" ? (
          <>
            <Title>{t("tabSettings")}</Title>
            <Settings pairing={pairing} syncedAt={copy?.syncedAt ?? null} now={now} />
          </>
        ) : (
          <>
            <SyncBanner
              pcName={pairing.pcName}
              status={status}
              syncing={syncing}
              syncedAt={copy?.syncedAt ?? null}
              now={now}
              quiet={tab === "next" && copy !== null}
            />
            {!copy ? (
              <View style={s.empty}>
                <Glow size={120}>
                  <Mascot state="nap" size={120} />
                </Glow>
                <Body center>{planLoaded ? t("firstSync", { pc: pairing.pcName }) : ""}</Body>
              </View>
            ) : tab === "today" ? (
              <Today
                bundle={copy.bundle}
                now={now}
                copyTime={offline ? copyLabel(copy.syncedAt, now) : null}
                onTime={(target) => {
                  void act((w) => setTarget(setMode(w, "timer"), target));
                  setTab("timer");
                }}
              />
            ) : (
              <Upcoming bundle={copy.bundle} now={now} />
            )}
          </>
        )}
        </FadeIn>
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
          <Glow size={168}>
            <Mascot state="idle" size={168} />
          </Glow>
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
  update: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.card, paddingVertical: 10, paddingHorizontal: 14 },
  updateText: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: colors.fg },
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 24, flexGrow: 1 },
  content: { gap: 14, flexGrow: 1 },
  empty: { alignItems: "center", gap: 14, paddingTop: 40 },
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
