"use client";

import { useEffect } from "react";

/**
 * Minimal PWA hook for capstone offline slice.
 * Registers /sw.js if present; exposes online/offline events for the outbox UI.
 * Keep the service worker hand-rolled (no next-pwa dep) so Vercel static + API routes stay untouched.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    const swUrl = "/sw.js";
    fetch(swUrl, { method: "HEAD" })
      .then((r) => {
        if (!r.ok) return;
        navigator.serviceWorker.register(swUrl).catch(() => undefined);
      })
      .catch(() => undefined);
  }, []);
  return null;
}
