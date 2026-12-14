// TEMPORARY: shared component kit (UI audit A2) for review before screens
// switch over. Delete app/dev/ before release. Only renders under
// `npm run dev:ios`; production builds (web and Capacitor) drop it.
import { notFound } from "next/navigation";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

export default async function KitPage() {
  if (process.env.NODE_ENV !== "production" && IS_CAPACITOR_BUILD) {
    const { default: Kit } = await import("./_kit/Kit");
    return <Kit />;
  }
  notFound();
}
