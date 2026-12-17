import { StyleSheet, Text } from "react-native";
import { t } from "../i18n";
import { colors, fonts } from "../theme";
import { canPinWidgets, pinWidget } from "../widget";
import { Button, Caption, Card } from "./kit";

/** Settings: puts one of the widgets of the design on the home screen. */
export function Widgets() {
  if (!canPinWidgets()) return null;
  return (
    <Card style={s.card}>
      <Caption>{t("widgets")}</Caption>
      <Text style={s.small}>{t("widgetsBody")}</Text>
      <Button label={t("addDoneWidget")} kind="secondary" onPress={() => pinWidget("done")} />
      <Button label={t("addChronoWidget")} kind="secondary" onPress={() => pinWidget("chrono")} />
      <Button label={t("addProgressWidget")} kind="secondary" onPress={() => pinWidget("progress")} />
      <Button label={t("addNextWidget")} kind="secondary" onPress={() => pinWidget("next")} />
      <Button label={t("addTodayWidget")} kind="secondary" onPress={() => pinWidget("today")} />
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 10 },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
});
