import { Image, View } from "react-native";
import { stills, type MascotState } from "./assets";

export type { MascotState } from "./assets";

/**
 * Pip, the mascot. Screens only ever write `<Mascot state="idle" size={168} />`: how Pip is drawn
 * (pre-rendered frames today, real-time 3D tomorrow) stays inside this folder.
 *
 * Pip is the 3D character of Atlas OS (src/design/mascot3d in the PC app), never the 2D drawing of
 * the design file. While the renders are not in assets/mascot, the box keeps its size and stays
 * empty: nothing else is drawn in Pip's place.
 */
export function Mascot({ state, size }: { state: MascotState; size: number }) {
  const source = stills[state];
  return (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel="Pip">
      {source ? <Image source={source} style={{ width: size, height: size }} resizeMode="contain" /> : null}
    </View>
  );
}
