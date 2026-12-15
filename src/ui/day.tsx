import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import { phoneLanguage, t } from "../i18n";
import type { Intensity } from "../protocol/bundle";
import { colors, fonts } from "../theme";

/** True when Android is set to remove animations: everything below then lands without moving. */
export function useReducedMotion(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => sub.remove();
  }, []);
  return still;
}

const INK = "#0b2a1a";
const LEVELS: Record<Intensity, number> = { light: 1, medium: 2, heavy: 3 };
const WORDS = { fr: { light: "Léger", medium: "Moyen", heavy: "Lourd" }, en: { light: "Light", medium: "Medium", heavy: "Heavy" } };

/** Three bars and a word: how heavy the task is (design 1a). */
export function IntensityBars({ level, done = false }: { level: Intensity; done?: boolean }) {
  const on = done ? colors.small : level === "heavy" ? colors.accentText : colors.small;
  return (
    <View style={s.intensity} accessible accessibilityLabel={WORDS[phoneLanguage()][level]}>
      <View style={s.bars}>
        {[7, 10, 13].map((h, i) => (
          <View key={h} style={{ width: 4, height: h, borderRadius: 2, backgroundColor: i < LEVELS[level] ? on : colors.borderStrong }} />
        ))}
      </View>
      <Text style={s.intensityWord}>{WORDS[phoneLanguage()][level]}</Text>
    </View>
  );
}

/**
 * The checkbox, a 48 dp target around a 26 dp disc. Ticking it takes 480 ms (design "Geste"): it
 * squeezes to 94 % under the finger with a light buzz, the green disc grows, the tick is drawn, and
 * the card around it (see `lift`) rises 2 px and settles. The row itself never leaves.
 */
export function Check({ checked, name, onPress }: { checked: boolean; name: string; onPress: (() => void) | null }) {
  const reduce = useReducedMotion();
  const squeeze = useRef(new Animated.Value(1)).current;
  const grow = useRef(new Animated.Value(checked ? 1 : 0)).current;
  const draw = useRef(new Animated.Value(checked ? 1 : 0)).current;
  const was = useRef(checked);
  useEffect(() => {
    if (checked && !was.current) {
      if (reduce) {
        grow.setValue(1);
        draw.setValue(1);
      } else {
        Animated.sequence([
          Animated.delay(90),
          Animated.timing(grow, { toValue: 1, duration: 90, easing: Easing.out(Easing.back(1.6)), useNativeDriver: false }),
          Animated.timing(draw, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
        ]).start();
      }
    } else if (!checked) {
      grow.setValue(0);
      draw.setValue(0);
    }
    was.current = checked;
  }, [checked, reduce, grow, draw]);

  const press = (to: number) => !reduce && Animated.timing(squeeze, { toValue: to, duration: 90, useNativeDriver: false }).start();
  const arm1 = draw.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 5.7, 5.7] });
  const arm2 = draw.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0, 11] });
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: onPress === null }}
      accessibilityLabel={name}
      disabled={onPress === null || checked}
      hitSlop={0}
      onPressIn={() => press(0.94)}
      onPressOut={() => press(1)}
      onPress={() => {
        try {
          Vibration.vibrate(12);
        } catch {
          // No vibrator: the tick is still drawn.
        }
        onPress?.();
      }}
      style={s.zone}
    >
      <Animated.View style={[s.disc, { transform: [{ scale: squeeze }] }]}>
        <Animated.View style={[s.fill, { opacity: grow, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]} />
        <Animated.View style={[s.arm, { left: 7.5, top: 12.2, width: arm1, transform: [{ rotate: "45deg" }] }]} />
        <Animated.View style={[s.arm, { left: 11.5, top: 16.2, width: arm2, transform: [{ rotate: "-50deg" }] }]} />
      </Animated.View>
    </Pressable>
  );
}

/** The half-filled disc of a task to pick up again. */
export function HalfDisc({ size = 26 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: colors.accentText, overflow: "hidden" }}>
      <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "50%", backgroundColor: colors.accentText }} />
    </View>
  );
}

/** The 60 px ring of the day: minutes planned of done tasks over minutes planned of the day. */
export function Ring({ percent, size = 60, stroke = 6 }: { percent: number; size?: number; stroke?: number }) {
  const p = Math.max(0, Math.min(100, percent)) / 100;
  const color = percent >= 100 ? colors.green : colors.accent;
  const half = (rot: number, left: boolean) => (
    <View style={{ position: "absolute", top: 0, [left ? "left" : "right"]: 0, width: size / 2, height: size, overflow: "hidden" }}>
      <View
        style={{
          position: "absolute", top: 0, [left ? "left" : "right"]: 0, width: size, height: size, borderRadius: size / 2, borderWidth: stroke,
          borderColor: "transparent",
          ...(left ? { borderBottomColor: color, borderLeftColor: color } : { borderTopColor: color, borderRightColor: color }),
          transform: [{ rotate: `${rot}deg` }],
        }}
      />
    </View>
  );
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: "#2a2e3a" }} />
      {p > 0 && half(-135 + 180 * Math.min(p / 0.5, 1), false)}
      {p > 0.5 && half(-135 + 180 * Math.min((p - 0.5) / 0.5, 1), true)}
      <View style={[StyleSheet.absoluteFill, s.center]}>
        <Text style={s.ringText}>{Math.round(percent)} %</Text>
      </View>
    </View>
  );
}

/** "Tâche terminée · Annuler", over the tab bar, for a few seconds (design 1c). */
export function UndoBar({ text, onUndo }: { text: string; onUndo: () => void }) {
  return (
    <View accessibilityLiveRegion="polite" style={s.toast}>
      <Text style={s.toastText}>{text}</Text>
      <Pressable accessibilityRole="button" onPress={onUndo} style={s.toastAction}>
        <Text style={s.toastActionText}>{t("undo")}</Text>
      </Pressable>
    </View>
  );
}

/** The card rises 2 px when its task has just been ticked, then settles (design "Geste"). */
export function useLift(done: boolean): { transform: { translateY: Animated.Value }[]; lifted: boolean } {
  const reduce = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;
  const [lifted, setLifted] = useState(false);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !reduce) {
      setLifted(true);
      Animated.sequence([
        Animated.delay(180),
        Animated.timing(y, { toValue: -2, duration: 140, useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 160, useNativeDriver: true }),
      ]).start(() => setLifted(false));
    }
    was.current = done;
  }, [done, reduce, y]);
  return { transform: [{ translateY: y }], lifted };
}

const s = StyleSheet.create({
  intensity: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: "auto" },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 13 },
  intensityWord: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  zone: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  disc: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.outline, alignItems: "center", justifyContent: "center", overflow: "visible" },
  fill: { position: "absolute", left: -2, top: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.green },
  arm: { position: "absolute", height: 2.6, borderRadius: 1.3, backgroundColor: INK, transformOrigin: "0% 50%" },
  center: { alignItems: "center", justifyContent: "center" },
  ringText: { fontFamily: fonts.monoMedium, fontSize: 13, color: colors.fg },
  toast: { position: "absolute", left: 16, right: 16, bottom: 72, minHeight: 52, backgroundColor: colors.fg, borderRadius: 14, paddingLeft: 16, paddingRight: 6, flexDirection: "row", alignItems: "center", elevation: 8 },
  toastText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.bg },
  toastAction: { minWidth: 64, minHeight: 48, alignItems: "center", justifyContent: "center" },
  toastActionText: { fontFamily: fonts.bodyBold, fontSize: 14, color: "#3f4fd0" },
});
