import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";

export async function notifyUpdateAvailable(version: string): Promise<boolean> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      const permission = await requestPermission();
      granted = permission === "granted";
    }
    if (granted) {
      sendNotification({
        title: "e-Munshi Desktop update available",
        body: `Version ${version} is ready to download from the desktop app.`,
      });
    }
    return granted;
  } catch {
    return false;
  }
}
