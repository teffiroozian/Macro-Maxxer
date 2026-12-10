import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

// Fire-and-forget iOS haptics. The web and the browser preview get nothing:
// the plugin's web fallback would buzz Android browsers through vibrate().
const native = () => Capacitor.isNativePlatform();
// "Add all to order" adds items in one loop: one buzz, not one per item.
let lastAt = 0;
const quiet = (run: () => Promise<unknown>) => {
  if (!native()) return;
  const now = Date.now();
  if (now - lastAt < 120) return;
  lastAt = now;
  run().catch(() => {});
};

/** A tab, segment or chip changed. */
export const hapticSelection = () => quiet(() => Haptics.selectionChanged());

/** A light tap: steppers, toggles, removing an item. */
export const hapticLight = () => quiet(() => Haptics.impact({ style: ImpactStyle.Light }));

/** Something landed in the order. */
export const hapticSuccess = () => quiet(() => Haptics.notification({ type: NotificationType.Success }));

/** A destructive or blocked action. */
export const hapticWarning = () => quiet(() => Haptics.notification({ type: NotificationType.Warning }));
