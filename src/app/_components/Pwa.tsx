"use client";

import { useEffect } from "react";

/** Registra o service worker — sem ele nao ha push nem install na home screen. */
export default function Pwa() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
