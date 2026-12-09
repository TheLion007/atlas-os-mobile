import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t, type ErrorKind } from "../i18n";
import { pairFromLink } from "../pairing/run";
import { colors, fonts } from "../theme";
import { ErrorBanner } from "../ui/ErrorBanner";
import { BackButton, Button } from "../ui/kit";

const FRAME = 260;

/** The corner brackets and the sweeping line of the design, over the live camera. */
function Frame({ children }: { children: React.ReactNode }) {
  const sweep = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(sweep, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);
  const corner = (pos: object, borders: object) => <View style={[s.corner, pos, borders]} />;
  return (
    <View style={s.frame}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={[s.sweep, { transform: [{ translateY: sweep.interpolate({ inputRange: [0, 1], outputRange: [0, 176] }) }] }]}
      />
      {corner({ left: 22, top: 22 }, { borderLeftWidth: 3, borderTopWidth: 3, borderTopLeftRadius: 10 })}
      {corner({ right: 22, top: 22 }, { borderRightWidth: 3, borderTopWidth: 3, borderTopRightRadius: 10 })}
      {corner({ left: 22, bottom: 22 }, { borderLeftWidth: 3, borderBottomWidth: 3, borderBottomLeftRadius: 10 })}
      {corner({ right: 22, bottom: 22 }, { borderRightWidth: 3, borderBottomWidth: 3, borderBottomRightRadius: 10 })}
    </View>
  );
}

/** Scan: the QR code Atlas OS shows. Every failure says what to do next. */
export default function Scan() {
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<{ kind: "scan" } | { kind: "busy" } | { kind: "error"; error: ErrorKind }>({ kind: "scan" });
  const busy = useRef(false);

  const onCode = async (text: string) => {
    if (busy.current) return;
    busy.current = true;
    setState({ kind: "busy" });
    const result = await pairFromLink(text);
    if (result.ok) router.replace({ pathname: "/done", params: { pc: result.pc } });
    else setState({ kind: "error", error: result.error });
  };
  const again = () => {
    busy.current = false;
    setState({ kind: "scan" });
  };

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.header}>
        <BackButton label={t("back")} onPress={() => router.back()} />
        <Text style={s.headerTitle}>{t("scanTitle")}</Text>
      </View>
      <View style={s.middle}>
        <Frame>
          {!permission || state.kind === "busy" ? (
            <ActivityIndicator color={colors.accent} style={StyleSheet.absoluteFill} />
          ) : permission.granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={state.kind === "scan" ? ({ data }) => void onCode(data) : undefined}
            />
          ) : null}
        </Frame>
        {permission && !permission.granted ? (
          <View style={s.hintBox}>
            <Text style={s.hint}>{permission.canAskAgain ? t("cameraAsk") : t("cameraDenied")}</Text>
            {permission.canAskAgain && <Button label={t("cameraAllow")} onPress={requestPermission} />}
          </View>
        ) : (
          <Text style={s.hint}>
            {t("aim", { path: t("settingsPhone") })}
          </Text>
        )}
        {state.kind === "error" && (
          <View style={s.error}>
            <ErrorBanner kind={state.error} />
          </View>
        )}
      </View>
      <View style={s.actions}>
        {state.kind === "error" && <Button label={t("retry")} onPress={again} />}
        <Button label={t("manualFromScan")} kind="secondary" onPress={() => router.replace("/manual")} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgDeep },
  header: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18 },
  headerTitle: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.fg },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  frame: { width: FRAME, height: FRAME, borderRadius: 24, backgroundColor: "#16181f", overflow: "hidden" },
  sweep: { position: "absolute", left: 0, right: 0, top: 36, height: 4, backgroundColor: colors.accent, shadowColor: colors.accent, shadowOpacity: 0.6, shadowRadius: 12, elevation: 8 },
  corner: { position: "absolute", width: 40, height: 40, borderColor: colors.accent },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.muted, textAlign: "center", maxWidth: 280, marginTop: 26 },
  hintBox: { alignItems: "center", gap: 14, marginTop: 8 },
  error: { alignSelf: "stretch", marginTop: 18 },
  actions: { paddingHorizontal: 24, paddingBottom: 28, gap: 10 },
});
