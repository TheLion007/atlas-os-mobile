import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t } from "../i18n";
import { savePairing, usePairing } from "../pairing/store";
import { parseAddress } from "../protocol/manual";
import { sync } from "../sync/store";
import { colors, fonts, radius } from "../theme";
import { BackButton, Button, Caption } from "../ui/kit";

/** A PC that changed address and was not found by itself: type the new one (design 1d). */
export default function Address() {
  const { pairing } = usePairing();
  const [address, setAddress] = useState("");
  const [bad, setBad] = useState(false);

  const submit = async () => {
    const where = parseAddress(address);
    if (!where) return setBad(true);
    if (!pairing) return;
    // Only where to look: the PC still has to prove it is the same one at the next sync.
    await savePairing({
      ...pairing,
      port: where.port,
      hosts: [where.host, ...pairing.hosts.filter((h) => h !== where.host)].slice(0, 6),
    });
    router.back();
    void sync();
  };

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <BackButton label={t("back")} onPress={() => router.back()} />
          <Text style={s.headerTitle}>{t("addressTitle")}</Text>
        </View>
        <Text style={s.help}>{t("addressIntro", { path: t("settingsPhone") })}</Text>
        <Caption>{t("addressLabel")}</Caption>
        <TextInput
          value={address}
          onChangeText={(v) => {
            setAddress(v);
            setBad(false);
          }}
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={pairing ? `${pairing.hosts[0]}:${pairing.port}` : ""}
          placeholderTextColor={colors.borderStrong}
          style={[s.input, { borderColor: bad ? colors.salmon : colors.borderStrong }]}
        />
        <Text style={[s.help, bad && { color: colors.salmon }]}>{bad ? t("addressBad") : t("addressHint")}</Text>
        <Button label={t("save")} disabled={address.trim() === ""} onPress={() => void submit()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { flexGrow: 1, padding: 20, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 10 },
  headerTitle: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.fg },
  help: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 19, color: colors.faint },
  input: { backgroundColor: colors.card, borderWidth: 1, borderRadius: radius.control, paddingHorizontal: 14, minHeight: 52, fontFamily: fonts.mono, fontSize: 16, color: colors.fg },
});
