import { useRef } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { phoneLanguage, t } from "../i18n";
import { forgetPairing } from "../pairing/store";
import { ago, dayKey, shortDate } from "../plan/format";
import type { Pairing } from "../protocol/pairing";
import { clock, stepTime } from "../reminder/plan";
import { setReminderTime, useReminder } from "../reminder/schedule";
import { colors, fonts, radius } from "../theme";
import { pendingFor, useUnfinished } from "../unfinished/store";
import { Button, Caption, Card } from "./kit";
import { Updates } from "./Updates";
import { Widgets } from "./Widgets";

/** The morning reminder, the paired PC and how to unpair it (design 1a, tab "Réglages"). */
export function Settings({ pairing, syncedAt, now }: { pairing: Pairing; syncedAt: number | null; now: number }) {
  const lang = phoneLanguage();
  const unsent = pendingFor(useUnfinished(), pairing.pcId).length;
  const body = unsent ? `${t("forgetBody")}\n\n${t("unfinishedLost", { n: String(unsent) })}` : t("forgetBody");
  const forget = () =>
    Alert.alert(t("forgetTitle", { pc: pairing.pcName }), body, [
      { text: t("cancel"), style: "cancel" },
      { text: t("forget"), style: "destructive", onPress: () => void forgetPairing() },
    ]);
  const since = [t("pairedOn", { date: shortDate(dayKey(new Date(pairing.pairedAt)), lang) })];
  if (syncedAt !== null) since.push(`${t("lastSync").toLowerCase()} ${ago(now - syncedAt, lang)}`);

  return (
    <View style={s.gap}>
      <Reminder />
      <Widgets />
      <Card style={s.card}>
        <Caption>{t("pairedDevice")}</Caption>
        <Text style={s.pc}>{pairing.pcName}</Text>
        <Text style={s.small}>{since.join(" · ")}</Text>
        <Row label={t("addressRow")} value={`${pairing.hosts[0]}:${pairing.port}`} />
        <Button label={t("forget")} kind="danger" onPress={forget} />
        <Text style={s.small}>{t("forgetNote")}</Text>
      </Card>
      <Updates />
      <Card style={s.card}>
        <Row label={t("onDevice")} value="" />
      </Card>
    </View>
  );
}

function Reminder() {
  const { minutes, denied } = useReminder();
  return (
    <Card style={s.card}>
      <Text style={s.reminderTitle}>{t("reminderTitle")}</Text>
      <Text style={[s.small, denied && { color: colors.amber }]}>{t(denied ? "reminderDenied" : "reminderBody")}</Text>
      <View style={s.row}>
        <Text style={s.time}>{clock(minutes)}</Text>
        <View style={s.steps}>
          <Step label="−" name={t("earlier")} steps={-1} />
          <Step label="+" name={t("later")} steps={1} />
        </View>
      </View>
    </Card>
  );
}

/** One tap moves the hour by 5 minutes; holding the button keeps going. */
function Step({ label, name, steps }: { label: string; name: string; steps: number }) {
  const { minutes } = useReminder();
  const value = useRef(minutes);
  value.current = minutes;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const move = () => {
    value.current = stepTime(value.current, steps);
    void setReminderTime(value.current);
  };
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={move}
      onLongPress={() => {
        timer.current = setInterval(move, 120);
      }}
      onPressOut={stop}
      style={({ pressed }) => [s.step, pressed && { opacity: 0.6 }]}
    >
      <Text style={s.stepText}>{label}</Text>
    </Pressable>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  gap: { gap: 14 },
  reminderTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.fg },
  time: { fontFamily: fonts.monoMedium, fontSize: 28, color: colors.fg, alignSelf: "center" },
  steps: { flexDirection: "row", gap: 8 },
  step: { width: 44, height: 44, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" },
  stepText: { fontFamily: fonts.mono, fontSize: 18, color: colors.fg },
  card: { gap: 10 },
  pc: { fontFamily: fonts.bodySemi, fontSize: 17, color: colors.fg },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  label: { fontFamily: fonts.body, fontSize: 13.5, color: colors.muted },
  value: { fontFamily: fonts.mono, fontSize: 12.5, color: colors.fg },
});
