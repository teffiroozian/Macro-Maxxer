import { redirect } from "next/navigation";
import NativeProfilePage from "@/components/native/NativeProfilePage";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import NativePullToRefresh from "@/components/native/NativePullToRefresh";

export default function ProfilePage() {
  if (!IS_CAPACITOR_BUILD) {
    redirect("/");
  }

  return <NativePullToRefresh><NativeProfilePage /></NativePullToRefresh>;
}
