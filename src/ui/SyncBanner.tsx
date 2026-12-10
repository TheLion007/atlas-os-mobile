import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { phoneLanguage, t } from "../i18n";
import { ago, isStale } from "../plan/format";
import type { SyncStatus } from "../sync/core";
import { sync } from "../sync/store";
import { colors, fonts, radius } from "../theme";
import { ErrorBanner } from "./ErrorBanner";
import { Button, Card } from "./kit";

/** Top of the plan: how fresh it is (design 1a), or why it could not be refreshed (1d). */
export function SyncBanner({
  pcName,
  status,
  syncing,
  syncedAt,
  now,
  quiet = false,
}: {
  pcName: string;
  status: SyncStatus | null;
  syncing: boolean;
  syncedAt: number | null;
  now: number;
  /** Say nothing while all is well (the 28-day view only shows problems). */
  quiet?: boolean;
}) {
  const when = syncedAt === null ? null : ago(now - syncedAt, phoneLanguage());
  if (status === "not_recognised")
    return (
      <View style={s.group}>
        <ErrorBanner kind="revoked" />
        <Button label={t("repair")} onPress={() => router.push("/scan")} />
      </View>
    );

  const stale = syncedAt !== null && isStale(syncedAt, now);

  if (status !== null && status !== "ok" && !syncing) {
    const text = {
      no_wifi: { title: t("noWifiTitle"), body: when ? t("offlineBody") : t("noWifiBody") },
      unreachable: { title: t("offlineTitle"), body: when ? t("offlineBody") : t("error.unreachable.body") },
      clock: { title: t("clockTitle"), body: t("clockBody") },
      failed: { title: t("failedTitle"), body: t("failedBody") },
    }[status];
    return (
      <View style={s.group}>
        <View accessibilityRole="alert" style={s.warning}>
          <View style={[s.dot, s.warningDot]} />
          <View style={{ flex: 1 }}>
            <Text style={s.warningTitle}>{when ? `${text.title} · ${when}` : text.title}</Text>
            <Text style={s.warningBody}>{stale && status !== "clock" && status !== "failed" ? t("staleBody") : text.body}</Text>
          </View>
        </View>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Button label={t("retry")} kind="secondary" onPress={() => void sync()} />
          </View>
          {status === "unreachable" && (
            <View style={{ flex: 1 }}>
              <Button label={t("changeAddress")} kind="secondary" onPress={() => router.push("/address")} />
            </View>
          )}
        </View>
      </View>
    );
  }

  // Not refused, just old: the app was not near the PC for a day.
  if (stale && !syncing)
    return (
      <View accessibilityRole="alert" style={s.warning}>
        <View style={[s.dot, s.warningDot]} />
        <View style={{ flex: 1 }}>
          <Text style={s.warningTitle}>{`${t("staleTitle")} ${when}`}</Text>
          <Text style={s.warningBody}>{t("staleBody")}</Text>
        </View>
      </View>
    );

  if (quiet) return null;
  const busy = syncing || !when;
  return (
    <Card style={s.fresh}>
      <View style={[s.dot, { backgroundColor: busy ? colors.steel : colors.green }]} />
      <Text style={s.freshText}>
        {busy ? (
          t("syncing")
        ) : (
          <>
            {t("lastSync")} <Text style={s.strong}>{when}</Text>
          </>
        )}
      </Text>
      <Text style={s.pc} numberOfLines={1}>
        {pcName}
      </Text>
    </Card>
  );
}

const s = StyleSheet.create({
  group: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  warningDot: { backgroundColor: colors.amber, marginTop: 6 },
  warning: { flexDirection: "row", gap: 9, alignItems: "flex-start", borderWidth: 1, borderRadius: radius.control, padding: 13, backgroundColor: colors.amber + "1a", borderColor: colors.amber + "4d" },
  warningTitle: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.amber },
  warningBody: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 19, color: colors.muted, marginTop: 3 },
  fresh: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 12, borderRadius: radius.control },
  freshText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  strong: { fontFamily: fonts.bodyBold, color: colors.fg },
  pc: { flex: 1, textAlign: "right", fontFamily: fonts.mono, fontSize: 11, color: colors.faint },
});
