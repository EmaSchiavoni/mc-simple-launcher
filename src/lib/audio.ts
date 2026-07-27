import errorSound from "@/assets/sounds/error.mp3";
import notificationSound from "@/assets/sounds/notification.mp3";

function playSound(src: string) {
  try {
    const audio = new Audio(src);
    audio.play().catch(() => {});
  } catch {
    // audio playback not available
  }
}

export function playError() {
  playSound(errorSound);
}

export function playNotification() {
  playSound(notificationSound);
}
