import { Alert, StyleSheet, Text, View } from "react-native";
import app from "../../app.json";
import { phoneLanguage, t } from "../i18n";
import { forgetPairing } from "../pairing/store";
import { ago, dayKey, shortDate } from "../plan/format";
import type { Pairing } from "../protocol/pairing";
import { colors, fonts } from "../theme";
import { Button, Caption, Card } from "./kit";

/** The paired PC and how to unpair it (design 1h; the morning reminder arrives with M5). */
export function Settings({ pairing, syncedAt, now }: { pairing: Pairing; syncedAt: number | null; now: number }) {
  const lang = phoneLanguage();
  const forget = () =>
    Alert.alert(t("forgetTitle", { pc: pairing.pcName }), t("forgetBody"), [
      { text: t("cancel"), style: "cancel" },
      { text: t("forget"), style: "destructive", onPress: () => void forgetPairing() },
    ]);
  const since = [t("pairedOn", { date: shortDate(dayKey(new Date(pairing.pairedAt)), lang) })];
  if (syncedAt !== null) since.push(`${t("lastSync").toLowerCase()} ${ago(now - syncedAt, lang)}`);

  return (
    <View style={s.gap}>
      <Card style={s.card}>
        <Caption>{t("pairedDevice")}</Caption>
        <Text style={s.pc}>{pairing.pcName}</Text>
        <Text style={s.small}>{since.join(" · ")}</Text>
        <Row label={t("addressRow")} value={`${pairing.hosts[0]}:${pairing.port}`} />
        <Button label={t("forget")} kind="danger" onPress={forget} />
        <Text style={s.small}>{t("forgetNote")}</Text>
      </Card>
      <Card style={s.card}>
        <Row label={t("appVersion")} value={app.expo.version} />
        <Row label={t("onDevice")} value="" />
      </Card>
    </View>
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
  card: { gap: 10 },
  pc: { fontFamily: fonts.bodySemi, fontSize: 17, color: colors.fg },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  label: { fontFamily: fonts.body, fontSize: 13.5, color: colors.muted },
  value: { fontFamily: fonts.mono, fontSize: 12.5, color: colors.fg },
});
