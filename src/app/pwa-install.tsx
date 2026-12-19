"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Navigator {
    standalone?: boolean;
  }
}

const DISMISS_KEY = "sp360-pwa-install-dismissed";

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function isNativeAndroidWebView() {
  const ua = navigator.userAgent;
  return /Android/i.test(ua) && (/; wv\)/i.test(ua) || /\bVersion\/\d+(?:\.\d+)* Chrome\//i.test(ua));
}

function isIosSafari() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

export function shouldRegisterPwaServiceWorker() {
  return !isNativeAndroidWebView() && !isStandalone();
}

export function PwaInstall() {
  const router = useRouter();
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  useEffect(() => {
    if (isStandalone() || isNativeAndroidWebView()) return;
    const android = /Android/i.test(navigator.userAgent);
    const ios = isIosSafari();
    const suppress = (event: Event) => event.preventDefault();
    window.addEventListener("beforeinstallprompt", suppress);
    const timer = window.setTimeout(() => {
    if (android || ios) {
      try {
        const key = android ? "sp360-play-install-dismissed" : DISMISS_KEY;
        if (window.localStorage.getItem(key) !== "1") setMode(android ? "android" : "ios");
      } catch { setMode(android ? "android" : "ios"); }
    }
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", suppress);
    };
  }, []);
  if (!mode) return null;
  const dismiss = () => {
    try { window.localStorage.setItem(mode === "android" ? "sp360-play-install-dismissed" : DISMISS_KEY, "1"); } catch {}
    setMode(null);
  };
  return (
    <aside className="pwa-install" role="region" aria-label="Install SalesPunch360">
      <div>
        <strong>Install SalesPunch360</strong>
        <span>{mode === "ios" ? "In Safari, tap Share, then Add to Home Screen." : "Download the Android app from Google Play."}</span>
      </div>
      <div className="pwa-install-actions">
        {mode === "android" ? <button type="button" onClick={() => { router.push("/android"); }}>Download from Google Play</button> : null}
        <button type="button" className="pwa-install-later" onClick={dismiss}>Not now</button>
      </div>
    </aside>
  );
}
