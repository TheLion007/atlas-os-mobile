import { StyleSheet, Switch, Text, View } from "react-native";
import app from "../../app.json";
import { t } from "../i18n";
import { colors, fonts } from "../theme";
import { check, download, install, setAutoCheck, useUpdate } from "../update/store";
import { Button, Caption, Card } from "./kit";

/** Settings: the installed version, the check, and the two taps that install an update. */
export function Updates() {
  const { auto, status, latest, error } = useUpdate();
  const current = app.expo.version;
  const offered = latest && (status === "available" || status === "downloading" || status === "ready");
  return (
    <Card style={s.card}>
      <Caption>{t("updates")}</Caption>
      <Text style={s.version}>{t("version", { v: current })}</Text>
      {offered ? (
        <>
          <Text style={s.title}>{t("updateAvailable")}</Text>
          <Text style={s.small}>{t(status === "ready" ? "updateReady" : "updateBody", { latest: latest.version, current })}</Text>
        </>
      ) : (
        status === "uptodate" && <Text style={s.small}>{t("upToDate")}</Text>
      )}
      {error && <Text style={[s.small, { color: colors.amber }]}>{t(`updateError.${error}`)}</Text>}
      {status === "ready" ? (
        <Button label={t("install")} onPress={() => void install()} />
      ) : offered ? (
        <Button label={t(status === "downloading" ? "downloading" : "download")} disabled={status === "downloading"} onPress={() => void download()} />
      ) : (
        <Button label={t(status === "checking" ? "checking" : "checkUpdates")} kind="secondary" disabled={status === "checking"} onPress={() => void check()} />
      )}
      <View style={s.row}>
        <Text style={s.label}>{t("autoCheck")}</Text>
        <Switch
          accessibilityLabel={t("autoCheck")}
          value={auto}
          onValueChange={(v) => void setAutoCheck(v)}
          trackColor={{ false: colors.border, true: colors.accent }}
          thumbColor={colors.fg}
        />
      </View>
      <Text style={s.small}>{t("autoCheckNote")}</Text>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 10 },
  version: { fontFamily: fonts.bodySemi, fontSize: 17, color: colors.fg },
  title: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.fg },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  label: { flex: 1, fontFamily: fonts.body, fontSize: 13.5, color: colors.muted },
});
