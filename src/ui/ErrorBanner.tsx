import { StyleSheet, Text, View } from "react-native";
import { errorText, errorTone, type ErrorKind } from "../i18n";
import { colors, fonts, radius } from "../theme";

/** The error box of the design: a dot, a title, one sentence on what to do. */
export function ErrorBanner({ kind }: { kind: ErrorKind }) {
  const { title, body } = errorText(kind);
  const tone = errorTone(kind) === "salmon" ? colors.salmon : colors.amber;
  return (
    <View
      accessibilityRole="alert"
      style={[s.box, { backgroundColor: tone + "1a", borderColor: tone + "4d" }]}
    >
      <View style={[s.dot, { backgroundColor: tone }]} />
      <View style={{ flex: 1 }}>
        <Text style={[s.title, { color: tone }]}>{title}</Text>
        <Text style={s.body}>{body}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: "row", gap: 9, alignItems: "flex-start", borderWidth: 1, borderRadius: radius.control, padding: 13 },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  title: { fontFamily: fonts.bodyBold, fontSize: 13.5 },
  body: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 19, color: colors.muted, marginTop: 3 },
});
