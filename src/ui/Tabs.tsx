import { Pressable, StyleSheet, Text, View } from "react-native";
import { t } from "../i18n";
import { colors, fonts } from "../theme";

export type TabId = "today" | "next" | "timer" | "settings";

/** The bottom navigation: Aujourd'hui / 28 jours / Minuteur / Réglages. */
export function Tabs({ value, onChange }: { value: TabId; onChange: (id: TabId) => void }) {
  const items: { id: TabId; label: string }[] = [
    { id: "today", label: t("tabToday") },
    { id: "next", label: t("tabNext") },
    { id: "timer", label: t("tabTimer") },
    { id: "settings", label: t("tabSettings") },
  ];
  return (
    <View style={s.bar}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable key={it.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(it.id)} android_ripple={{ color: colors.raised }} style={s.tab}>
            <View style={[s.mark, on && { backgroundColor: colors.accent }]} />
            <Text style={[s.label, { color: on ? colors.fg : colors.faint }]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  tab: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 12 },
  mark: { width: 22, height: 3, borderRadius: 2, backgroundColor: "transparent" },
  label: { fontFamily: fonts.bodySemi, fontSize: 12.5 },
});
