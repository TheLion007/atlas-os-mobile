import { StyleSheet, Text } from "react-native";
import { t } from "../i18n";
import { colors, fonts } from "../theme";
import { canPinWidgets, pinWidget, type WidgetKind } from "../widget";
import { Button, Caption, Card } from "./kit";

/** The essential ones first, then the useful, then the extras. */
const KINDS: WidgetKind[] = ["done", "chrono", "progress", "next", "today", "assistant", "resume", "week", "worked", "sync", "due", "streak", "month", "shortcuts"];

/** Settings: puts one of the widgets of the design on the home screen. */
export function Widgets() {
  if (!canPinWidgets()) return null;
  return (
    <Card style={s.card}>
      <Caption>{t("widgets")}</Caption>
      <Text style={s.small}>{t("widgetsBody")}</Text>
      {KINDS.map((kind) => (
        <Button key={kind} label={t("addWidget").replace("{name}", t(`wn.${kind}`))} kind="secondary" onPress={() => pinWidget(kind)} />
      ))}
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 10 },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
});
