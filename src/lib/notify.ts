import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import i18n from "@/lib/i18n";

let permissionState: boolean | null = null;

async function ensurePermission(): Promise<boolean> {
  if (permissionState !== null) {
    return permissionState;
  }
  const granted = await isPermissionGranted();
  if (!granted) {
    const result = await requestPermission();
    permissionState = result === "granted";
  } else {
    permissionState = true;
  }
  return permissionState;
}

export async function initNotifications(): Promise<void> {
  await ensurePermission();
}

export async function notifyInstallComplete(versionName: string): Promise<void> {
  const hasPermission = await ensurePermission();
  if (!hasPermission) return;
  sendNotification({
    title: i18n.t("common.installComplete"),
    body: versionName,
  });
}

export async function notifyError(title: string, body: string): Promise<void> {
  const hasPermission = await ensurePermission();
  if (!hasPermission) return;
  sendNotification({ title, body });
}