import * as Network from "expo-network";
import { useEffect } from "react";
import { AppState } from "react-native";
import { reschedule } from "../reminder/schedule";
import { sync } from "./store";
import { updateWidgets } from "../widget";
import { setBackgroundSync } from "./task";

/**
 * Syncs when the app opens, when it comes back to the screen and when Wi-Fi comes back.
 * `device`: undefined while the pairing is still being read, null when not paired.
 */
export function useAutoSync(device: string | null | undefined): void {
  useEffect(() => {
    if (device === undefined) return;
    void setBackgroundSync(device !== null);
    // Unpaired: the reminders and the widgets go with the plan.
    if (!device) return void Promise.all([reschedule(), updateWidgets(null, null)]);
    void sync();
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") void sync();
    });
    let wifi = true;
    const net = Network.addNetworkStateListener(({ type }) => {
      const now = type === Network.NetworkStateType.WIFI;
      if (now && !wifi) void sync();
      wifi = now;
    });
    return () => {
      app.remove();
      net.remove();
    };
  }, [device]);
}
