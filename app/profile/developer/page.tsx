import { redirect } from "next/navigation";
import NativeDeveloperPage from "@/components/native/profile/NativeDeveloperPage";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

// Hidden test tools for the iPhone app (audit A3.7); not part of the website.
export default function DeveloperPage() {
  if (!IS_CAPACITOR_BUILD) redirect("/");
  return <NativeDeveloperPage />;
}
