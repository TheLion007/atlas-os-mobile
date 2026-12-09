import type { ImageSourcePropType } from "react-native";

/**
 * What Pip can be doing. One entry per state the design shows:
 * idle (welcome, breathing + blinking), cheer (paired), nap (nothing planned),
 * plus the fixed picture used by widgets and the notification (`icon`).
 */
export type MascotState = "idle" | "cheer" | "nap" | "icon";

/**
 * Pre-rendered from Atlas OS's 3D Pip (see CLAUDE.md). Each entry becomes `require("../../assets/
 * mascot/<state>.webp")` once the render exists; until then it is null and the Mascot draws nothing.
 */
export const stills: Record<MascotState, ImageSourcePropType | null> = {
  idle: null,
  cheer: null,
  nap: null,
  icon: null,
};
