import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, View } from "react-native";
import { stills, type MascotState } from "./assets";

export type { MascotState } from "./assets";

/**
 * Pip, the mascot. Screens only ever write `<Mascot state="idle" size={168} />`: how Pip is drawn
 * (renders of the 3D character today, real-time 3D tomorrow) stays inside this folder.
 *
 * Pip is the 3D character of Atlas OS, never the 2D drawing of the design file. The pictures come
 * from Atlas OS's own code (see CLAUDE.md); the movement below follows the design's keyframes:
 * mascot-bob (idle), mascot-cheer (cheer), a slow breath (nap).
 */
export function Mascot({ state, size, once = false }: { state: MascotState; size: number; once?: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  // Pip holds still when Android is set to remove animations.
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    v.setValue(0);
    if (state === "icon" || still) return;
    const [ms, easing] =
      state === "cheer" ? [1100, Easing.out(Easing.back(1.6))] : state === "nap" ? [3200, Easing.inOut(Easing.ease)] : [1700, Easing.inOut(Easing.ease)];
    // `once`: a single reaction when the state changes, then Pip holds still (the day's header).
    const wrap = (a: Animated.CompositeAnimation) => (once ? a : Animated.loop(a));
    const loop = wrap(
      state === "cheer"
        ? Animated.sequence([
            Animated.timing(v, { toValue: 1, duration: ms * 0.3, easing, useNativeDriver: true }),
            Animated.timing(v, { toValue: 0, duration: ms * 0.7, easing: Easing.bounce, useNativeDriver: true }),
          ])
        : Animated.sequence([
            Animated.timing(v, { toValue: 1, duration: ms, easing, useNativeDriver: true }),
            Animated.timing(v, { toValue: 0, duration: ms, easing, useNativeDriver: true }),
          ]),
    );
    loop.start();
    return () => loop.stop();
  }, [state, still, v]);

  const lift = state === "cheer" ? -size * 0.09 : state === "idle" ? -3 : 0;
  const breath = state === "nap" ? 0.025 : 0;
  return (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel="Pip">
      <Animated.Image
        source={stills[state]}
        resizeMode="contain"
        style={{
          width: size,
          height: size,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, lift] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + breath] }) },
          ],
        }}
      />
    </View>
  );
}
