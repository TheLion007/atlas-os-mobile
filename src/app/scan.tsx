import { CameraView, useCameraPermissions } from "expo-camera";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { t, type Key } from "../i18n";
import { toBase64url } from "../protocol/bytes";
import { pairWithPc, parsePairingLink } from "../protocol/pairing";
import { savePairing } from "../pairing/store";
import { ACCENT, useColors } from "../theme";

type Step =
  | { kind: "scan" }
  | { kind: "pairing"; pc: string }
  | { kind: "done"; pc: string }
  | { kind: "error"; message: Key };

/** The phone's name, as the PC will show it in Settings › Phone. */
function phoneName(): string {
  const k = Platform.constants as { Brand?: string; Model?: string };
  const name = [k.Brand, k.Model].filter(Boolean).join(" ").trim();
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : "Android";
}

/**
 * Pairing: scan the QR code Atlas OS shows (or paste its link), prove we hold the key, and keep
 * the pairing in the secure store. Every failure says what to do next.
 */
export default function Scan() {
  const c = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const [step, setStep] = useState<Step>({ kind: "scan" });
  const [link, setLink] = useState("");
  const busy = useRef(false);

  const handle = async (text: string) => {
    if (busy.current) return;
    busy.current = true;
    const parsed = parsePairingLink(text);
    if (!parsed.ok) {
      setStep({ kind: "error", message: `problem.${parsed.problem}` });
      return;
    }
    setStep({ kind: "pairing", pc: parsed.offer.pcName });
    const result = await pairWithPc(parsed.offer, {
      name: phoneName(),
      nonce: toBase64url(Crypto.getRandomBytes(16)),
      now: Date.now,
      fetch: (url, init) => fetch(url, init),
    });
    if (!result.ok) {
      setStep({ kind: "error", message: `error.${result.error}` });
      return;
    }
    try {
      await savePairing(result.pairing);
      setStep({ kind: "done", pc: result.pairing.pcName });
    } catch {
      setStep({ kind: "error", message: "error.storage" });
    }
  };

  const again = () => {
    busy.current = false;
    setStep({ kind: "scan" });
  };

  if (step.kind !== "scan")
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        {step.kind === "pairing" && <ActivityIndicator color={ACCENT} size="large" />}
        <Text style={[styles.message, { color: step.kind === "error" ? c.danger : c.fg }]}>
          {step.kind === "pairing"
            ? t("pairing", { pc: step.pc })
            : step.kind === "done"
              ? t("paired", { pc: step.pc })
              : t(step.message)}
        </Text>
        {step.kind === "done" && (
          <Pressable accessibilityRole="button" style={styles.primary} onPress={() => router.back()}>
            <Text style={styles.primaryText}>{t("done")}</Text>
          </Pressable>
        )}
        {step.kind === "error" && (
          <Pressable accessibilityRole="button" style={styles.primary} onPress={again}>
            <Text style={styles.primaryText}>{t("retry")}</Text>
          </Pressable>
        )}
      </View>
    );

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { backgroundColor: c.bg }]}
      keyboardShouldPersistTaps="handled"
    >
      {!permission ? (
        <ActivityIndicator color={ACCENT} />
      ) : permission.granted ? (
        <>
          <View style={styles.cameraBox}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => void handle(data)}
            />
          </View>
          <Text style={[styles.hint, { color: c.muted }]}>{t("aim")}</Text>
        </>
      ) : (
        <View style={[styles.card, { backgroundColor: c.card }]}>
          <Text style={[styles.hint, { color: c.fg }]}>
            {permission.canAskAgain ? t("cameraAsk") : t("cameraDenied")}
          </Text>
          {permission.canAskAgain && (
            <Pressable accessibilityRole="button" style={styles.primary} onPress={requestPermission}>
              <Text style={styles.primaryText}>{t("cameraAllow")}</Text>
            </Pressable>
          )}
        </View>
      )}
      <View style={[styles.card, { backgroundColor: c.card }]}>
        <Text style={[styles.label, { color: c.muted }]}>{t("pasteLabel")}</Text>
        <TextInput
          value={link}
          onChangeText={setLink}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="atlas-os://pair?…"
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.fg, borderColor: c.border }]}
        />
        <Pressable
          accessibilityRole="button"
          disabled={link.trim() === ""}
          style={[styles.primary, link.trim() === "" && styles.disabled]}
          onPress={() => void handle(link)}
        >
          <Text style={styles.primaryText}>{t("pasteButton")}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 14 },
  center: { flex: 1, padding: 24, justifyContent: "center", alignItems: "center", gap: 18 },
  cameraBox: { width: "100%", aspectRatio: 1, borderRadius: 20, overflow: "hidden" },
  card: { borderRadius: 20, padding: 16, gap: 10 },
  hint: { fontSize: 14, lineHeight: 20, textAlign: "center" },
  label: { fontSize: 13 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  message: { fontSize: 16, lineHeight: 23, textAlign: "center" },
  primary: { backgroundColor: ACCENT, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 22, alignItems: "center" },
  primaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});
