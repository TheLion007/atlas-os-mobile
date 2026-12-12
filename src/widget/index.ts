import { requireOptionalNativeModule } from "expo";
import { phoneLanguage } from "../i18n";
import type { Copy, SyncStatus } from "../sync/core";
import { widgetSnapshot } from "./snapshot";

interface Native {
  update(json: string | null): Promise<void>;
  canPin(): boolean;
  pin(wide: boolean): Promise<boolean>;
}

const native = requireOptionalNativeModule<Native>("AtlasWidgets");

/** Hands the widgets the plan on screen; null when there is none (not paired). Never throws. */
export async function updateWidgets(copy: Copy | null, status: SyncStatus | null): Promise<void> {
  try {
    await native?.update(copy ? JSON.stringify(widgetSnapshot(copy.bundle, copy.syncedAt, status, phoneLanguage())) : null);
  } catch {
    // A widget that cannot be redrawn keeps what it shows; the app goes on.
  }
}

export const canPinWidgets = (): boolean => native?.canPin() ?? false;
export const pinWidget = (wide: boolean): void => void native?.pin(wide).catch(() => {});
