import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { sync } from "./store";

/**
 * The sync Android runs now and then while the app is closed (WorkManager: about every 15 minutes
 * at best, when the system allows). Defined at startup, outside any screen (see index.js).
 */
const NAME = "atlas-plan-sync";

TaskManager.defineTask(NAME, async () => {
  try {
    await sync();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function setBackgroundSync(on: boolean): Promise<void> {
  try {
    if (on) await BackgroundTask.registerTaskAsync(NAME, { minimumInterval: 15 });
    else if (await TaskManager.isTaskRegisteredAsync(NAME)) await BackgroundTask.unregisterTaskAsync(NAME);
  } catch {
    // A phone that refuses background work still syncs when the app is opened.
  }
}
