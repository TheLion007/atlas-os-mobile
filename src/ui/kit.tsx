import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts, radius } from "../theme";

/** Small mono caption in capitals, like "SUR TON PC". */
export function Caption({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Text style={s.caption}>{children}</Text>
    </View>
  );
}

export function Title({ children, size = 28 }: { children: ReactNode; size?: number }) {
  return <Text style={[s.title, { fontSize: size, lineHeight: size * 1.15 }]}>{children}</Text>;
}

export function Body({ children, center = false }: { children: ReactNode; center?: boolean }) {
  return <Text style={[s.body, center && { textAlign: "center" }]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  kind = "primary",
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  const primary = kind === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        primary ? s.buttonPrimary : kind === "danger" ? s.buttonDanger : s.buttonSecondary,
        { minHeight: primary ? 52 : 48 },
        (pressed || disabled) && { opacity: 0.6 },
        pressed && s.pressed,
      ]}
    >
      <Text style={[primary ? s.buttonPrimaryText : s.buttonSecondaryText, kind === "danger" && { color: colors.salmon }]}>{label}</Text>
    </Pressable>
  );
}

/** The 44px square button with an arrow, top left of sub-screens. */
export function BackButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.back, pressed && s.pressed]}>
      <Text style={{ color: colors.fg, fontSize: 17 }}>←</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** A light wash of the colour of a task's state: late, due, priority. */
export const stateWash = (tone: string, angle = "135deg") => ({
  experimental_backgroundImage: `linear-gradient(${angle}, ${tone}26 0%, ${tone}00 65%)`,
});

/** The soft halo the design puts behind Pip. */
export function Glow({ size, children }: { size: number; children: ReactNode }) {
  const halo = size * 1.7;
  const offset = (size - halo) / 2;
  return (
    <View style={{ width: size, height: size }}>
      <View
        pointerEvents="none"
        style={{ position: "absolute", left: offset, top: offset, width: halo, height: halo, experimental_backgroundImage: `radial-gradient(circle closest-side, ${colors.accent}3d 0%, ${colors.accent}00 100%)` }}
      />
      {children}
    </View>
  );
}

export function Pill({ children, dot }: { children: ReactNode; dot: string }) {
  return (
    <View style={s.pill}>
      <View style={[s.pillDot, { backgroundColor: dot }]} />
      <Text style={s.pillText}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  caption: { fontFamily: fonts.monoMedium, fontSize: 11, letterSpacing: 0.9, textTransform: "uppercase", color: colors.faint },
  title: { fontFamily: fonts.title, color: colors.fg, letterSpacing: -0.5 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: colors.muted },
  button: { borderRadius: radius.control, alignItems: "center", justifyContent: "center", paddingHorizontal: 22 },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { borderWidth: 1, borderColor: colors.border },
  buttonDanger: { borderWidth: 1, borderColor: colors.salmon + "4d" },
  buttonPrimaryText: { fontFamily: fonts.bodyBold, fontSize: 15, color: "#ffffff" },
  buttonSecondaryText: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  pressed: { transform: [{ scale: 0.98 }] },
  back: { width: 44, height: 44, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: 16 },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14, alignSelf: "center" },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontFamily: fonts.body, fontSize: 12.5, color: colors.muted },
});
