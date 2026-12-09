import type { ImageSourcePropType } from "react-native";

/**
 * What Pip can be doing. One entry per state the design shows:
 * idle (welcome: bobbing), cheer (paired: jumping), nap (nothing planned: slow breathing),
 * icon (the fixed picture for widgets and the notification, never animated).
 */
export type MascotState = "idle" | "cheer" | "nap" | "icon";

/**
 * Renders of Atlas OS's 3D Pip (src/design/mascot3d), 512×512, transparent. They are pictures:
 * the motion is added by Mascot.tsx, as the design does (it moves the whole figure).
 */
export const stills: Record<MascotState, ImageSourcePropType> = {
  idle: require("../../assets/mascot/idle.png"),
  cheer: require("../../assets/mascot/cheer.png"),
  nap: require("../../assets/mascot/nap.png"),
  icon: require("../../assets/mascot/icon.png"),
};
