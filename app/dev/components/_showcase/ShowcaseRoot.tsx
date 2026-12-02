"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Gallery = dynamic(() => import("./Gallery"), { ssr: false });
const Frame = dynamic(() => import("./Frame"), { ssr: false });

declare global { interface Window { __scSandbox?: boolean } }

// Nothing renders until the storage sandbox is confirmed, so the showcase can
// never write sample data into the real cart.
export default function ShowcaseRoot({ view }: { view: "gallery" | "frame" }) {
  const [status, setStatus] = useState<"checking" | "ready" | "blocked">("checking");
  useEffect(() => {
    const timer = setTimeout(() => {
      if (window.__scSandbox) { setStatus("ready"); return; }
      // Reached by an in-app navigation, where inline scripts do not run.
      const key = "sc-reloaded";
      if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, "1"); location.reload(); return; }
      sessionStorage.removeItem(key);
      setStatus("blocked");
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (status !== "ready") return;
    sessionStorage.removeItem("sc-reloaded");
    const home = location.href;
    // Leaving through an in-app link must not carry the sandbox into the app.
    return () => { setTimeout(() => {
      if (location.pathname.startsWith("/dev/components")) return;
      if (view === "frame") location.replace(home); else location.reload();
    }, 50); };
  }, [status, view]);
  if (status === "blocked") return <p style={{ padding: 24 }}>The storage sandbox could not start, so the showcase stayed off to protect your real cart. Reload the page to try again.</p>;
  if (status === "checking") return null;
  return view === "gallery" ? <Gallery /> : <Frame />;
}
