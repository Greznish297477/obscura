import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export interface UpdateOffer {
  version: string;
  date?: string;
  body?: string;
  _raw: Update;
}

export async function checkForUpdates(): Promise<UpdateOffer | null> {
  try {
    const update = await check();
    if (!update) return null;
    return {
      version: update.version,
      date: update.date ?? undefined,
      body: update.body ?? undefined,
      _raw: update
    };
  } catch (e) {
    console.error("update check failed:", e);
    return null;
  }
}

export async function installUpdate(
  offer: UpdateOffer,
  onProgress?: (percent: number) => void
): Promise<void> {
  let downloaded = 0;
  let total = 0;

  await offer._raw.downloadAndInstall((event) => {
    switch (event.event) {
      case "Started":
        total = event.data.contentLength ?? 0;
        break;
      case "Progress":
        downloaded += event.data.chunkLength;
        if (total > 0) onProgress?.(Math.round((downloaded / total) * 100));
        break;
      case "Finished":
        onProgress?.(100);
        break;
    }
  });

  await relaunch();
}
