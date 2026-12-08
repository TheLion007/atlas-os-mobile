import { useColorScheme } from "react-native";

/** Atlas OS's accent and surfaces, so the phone feels like the PC app. */
export const ACCENT = "#5B6CF0";
const THEMES = {
  light: { bg: "#F4F6FA", card: "#FFFFFF", fg: "#14161C", muted: "#5E6472", border: "#DDE1EA", danger: "#C0392B" },
  dark: { bg: "#121419", card: "#1C1F27", fg: "#EEF0F5", muted: "#9AA0AE", border: "#2C303B", danger: "#E5735F" },
};
export type Colors = (typeof THEMES)["light"];

export function useColors(): Colors {
  return THEMES[useColorScheme() === "dark" ? "dark" : "light"];
}
