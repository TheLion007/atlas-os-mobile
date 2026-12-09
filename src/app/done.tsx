import { router, useLocalSearchParams } from "expo-router";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { useEffect, useRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { t } from "../i18n";
import { Mascot } from "../mascot/Mascot";
import { colors, fonts } from "../theme";
import { Button } from "../ui/kit";

/** A green ring that grows and fades, as in the design. */
function Ring({ delay }: { delay: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        s.ring,
        {
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.9] }) }],
        },
      ]}
    />
  );
}

/** Success: "C'est appairé." The block count of the design is data, so it is not shown. */
export default function Done() {
  const { pc } = useLocalSearchParams<{ pc?: string }>();
  return (
    <SafeAreaView style={s.screen}>
      <View style={s.mascot}>
        <Ring delay={0} />
        <Ring delay={600} />
        <Mascot state="cheer" size={160} />
      </View>
      <Text style={s.title}>{t("paired")}</Text>
      <Text style={s.body}>
        {t("pairedBody", { pc: "\u0000" })
          .split("\u0000")
          .flatMap((part, i) => (i === 0 ? [part] : [<Text key={i} style={s.pc}>{pc}</Text>, part]))}
      </Text>
      <View style={{ marginTop: 30, minWidth: 220 }}>
        <Button label={t("seePlan")} onPress={() => router.replace("/")} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: 24 },
  mascot: { alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: colors.green },
  title: { fontFamily: fonts.title, fontSize: 28, letterSpacing: -0.5, color: colors.fg, marginTop: 32, marginBottom: 12 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: colors.muted, maxWidth: 290, textAlign: "center" },
  pc: { fontFamily: fonts.bodySemi, color: colors.fg },
});
