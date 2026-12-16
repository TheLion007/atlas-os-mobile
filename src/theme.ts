import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from "@expo-google-fonts/instrument-sans";
import { JetBrainsMono_400Regular, JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono";
import { useFonts } from "expo-font";

/**
 * The design tokens, taken from the Claude Design artifact (see CLAUDE.md): the one place where
 * colours, fonts and radii live. Screens import from here and never write a hex value.
 * The design is dark only.
 */
export const colors = {
  bg: "#121419",
  bgDeep: "#0b0c10",
  surface: "#171a20",
  card: "#1c1f27",
  raised: "#252933",
  border: "#2f3440",
  borderStrong: "#424856",
  fg: "#e9ecf2",
  muted: "#a3a9b8",
  faint: "#7d8497",
  /** Small texts on the cards: 5,2:1, where `faint` only reaches 4,4:1 (design, "Mesures"). */
  small: "#8a91a3",
  /** The empty checkbox outline: 3,3:1 on the card. */
  outline: "#7d8497",
  accent: "#4f60e8",
  accentText: "#a3abf3",
  salmon: "#ff7a8a",
  amber: "#e6c14a",
  green: "#5bd08f",
  steel: "#a4b8da",
} as const;

/** 12 for controls (buttons, fields), 20 for cards. */
export const radius = { control: 12, card: 20, pill: 999 } as const;

export const fonts = {
  body: "InstrumentSans_400Regular",
  bodyMedium: "InstrumentSans_500Medium",
  bodySemi: "InstrumentSans_600SemiBold",
  bodyBold: "InstrumentSans_700Bold",
  title: "BricolageGrotesque_800ExtraBold",
  titleMedium: "BricolageGrotesque_700Bold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
} as const;

export const theme = { colors, radius, fonts } as const;

/** Loads the design's fonts; false until they are ready (the splash screen stays up). */
export function useAtlasFonts(): boolean {
  const [loaded, error] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });
  return loaded || error != null;
}
