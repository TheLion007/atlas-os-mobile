import { router } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t, type ErrorKind } from "../i18n";
import { pairFromCode } from "../pairing/run";
import { cleanGroup, isCompleteCode } from "../protocol/manual";
import { colors, fonts, radius } from "../theme";
import { ErrorBanner } from "../ui/ErrorBanner";
import { BackButton, Button, Caption } from "../ui/kit";

/** Manual entry: the PC's address and the 8-character backup code, in two groups of 4. */
export default function Manual() {
  const [address, setAddress] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [focus, setFocus] = useState<"address" | "first" | "second" | null>(null);
  const [error, setError] = useState<ErrorKind | null>(null);
  const [busy, setBusy] = useState(false);
  const secondRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    setBusy(true);
    const result = await pairFromCode(address, first, second);
    setBusy(false);
    if (result.ok) router.replace({ pathname: "/done", params: { pc: result.pc } });
    else setError(result.error);
  };

  const wrong = error === "expired_code" || error === "unknown_code" || error === "bad_proof" || error === "invalid";
  const box = (name: "first" | "second") => [
    s.codeBox,
    { borderColor: wrong ? colors.salmon : focus === name ? colors.accent : colors.border },
    focus === name && !wrong && s.codeFocus,
  ];

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <BackButton label={t("back")} onPress={() => router.back()} />
          <Text style={s.headerTitle}>{t("manualTitle")}</Text>
        </View>
        <Text style={s.intro}>{t("manualIntro", { path: t("settingsPhone") })}</Text>

        <View style={s.field}>
          <Caption>{t("addressLabel")}</Caption>
          <TextInput
            value={address}
            onChangeText={(v) => {
              setAddress(v);
              setError(null);
            }}
            onFocus={() => setFocus("address")}
            onBlur={() => setFocus(null)}
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="192.168.0.138:47613"
            placeholderTextColor={colors.borderStrong}
            style={[s.address, { borderColor: focus === "address" ? colors.accent : colors.borderStrong }]}
          />
          <Text style={s.help}>{t("addressHint")}</Text>
        </View>

        <View style={s.field}>
          <Caption>{t("codeLabel")}</Caption>
          <View style={s.codeRow}>
            <TextInput
              value={first}
              onChangeText={(v) => {
                const g = cleanGroup(v);
                setFirst(g);
                setError(null);
                if (g.length === 4) secondRef.current?.focus();
              }}
              onFocus={() => setFocus("first")}
              onBlur={() => setFocus(null)}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={4}
              style={[box("first"), s.codeText]}
            />
            <Text style={s.dash}>—</Text>
            <TextInput
              ref={secondRef}
              value={second}
              onChangeText={(v) => {
                setSecond(cleanGroup(v));
                setError(null);
              }}
              onFocus={() => setFocus("second")}
              onBlur={() => setFocus(null)}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={4}
              style={[box("second"), s.codeText]}
            />
          </View>
          {error ? <ErrorBanner kind={error} /> : <Text style={s.help}>{t("codeHint")}</Text>}
        </View>

        <View style={s.actions}>
          <Button
            label={error ? t("retry") : t("pairButton")}
            disabled={busy || address.trim() === "" || !isCompleteCode(first, second)}
            onPress={() => void submit()}
          />
          <Button label={error ? t("scanNew") : t("backToScan")} kind="secondary" onPress={() => router.replace("/scan")} />
        </View>

        <View style={s.secret}>
          <View style={s.info}>
            <Text style={s.infoMark}>i</Text>
          </View>
          <Text style={s.secretText}>{t("secretNote")}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { flexGrow: 1, padding: 20, paddingBottom: 28 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 22 },
  headerTitle: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.fg },
  intro: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 22, color: colors.muted, marginBottom: 22 },
  field: { gap: 8, marginBottom: 18 },
  address: { backgroundColor: colors.card, borderWidth: 1, borderRadius: radius.control, paddingHorizontal: 14, minHeight: 52, fontFamily: fonts.mono, fontSize: 16, color: colors.fg },
  help: { fontFamily: fonts.body, fontSize: 11.5, color: colors.faint },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  codeBox: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderRadius: radius.control, minHeight: 60 },
  codeFocus: { shadowColor: colors.accent, elevation: 4 },
  codeText: { fontFamily: fonts.monoMedium, fontSize: 24, letterSpacing: 5, color: colors.fg, textAlign: "center" },
  dash: { color: colors.borderStrong, fontSize: 18 },
  actions: { marginTop: 6, gap: 10 },
  secret: { marginTop: "auto", paddingTop: 22, flexDirection: "row", gap: 11, alignItems: "flex-start" },
  info: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.borderStrong, alignItems: "center", justifyContent: "center", marginTop: 1 },
  infoMark: { fontFamily: fonts.body, fontSize: 10, color: colors.faint },
  secretText: { flex: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
});
