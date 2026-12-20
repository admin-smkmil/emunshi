import {
  check,
  type DownloadEvent,
  type Update,
} from "@tauri-apps/plugin-updater";

import type { UpdateProgress } from "./types";

export type { Update };

export async function checkForUpdate(): Promise<Update | null> {
  return check({ timeout: 15_000 });
}

export async function downloadAndInstallUpdate(
  update: Update,
  onProgress: (progress: UpdateProgress) => void,
): Promise<void> {
  let total = 0;
  let received = 0;
  onProgress({ phase: "downloading", percent: 0 });

  await update.downloadAndInstall((event: DownloadEvent) => {
    if (event.event === "Started") {
      total = event.data.contentLength ?? 0;
      onProgress({ phase: "downloading", percent: 0 });
    } else if (event.event === "Progress") {
      received += event.data.chunkLength;
      onProgress({
        phase: "downloading",
        percent: total > 0 ? Math.min(99, Math.round((received / total) * 100)) : null,
      });
    } else {
      onProgress({ phase: "installing", percent: null });
    }
  });
}
