import { LauncherService } from "@/bindings/mc-simple-launcher";
import i18n from "@/lib/i18n";

let permissionState: boolean | null = null;

async function ensurePermission(): Promise<boolean> {
  if (permissionState !== null) {
    return permissionState;
  }
  const granted = await LauncherService.IsNotificationPermissionGranted();
  if (!granted) {
    const result = await LauncherService.RequestNotificationPermission();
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
  LauncherService.SendNotification(i18n.t("common.installComplete"), versionName).catch(() => {});
}

export async function notifyError(title: string, body: string): Promise<void> {
  const hasPermission = await ensurePermission();
  if (!hasPermission) return;
  LauncherService.SendNotification(title, body).catch(() => {});
}
