"use client";

import { useEffect } from "react";

const SENSITIVE_CACHE_NAMES = ["apis"];

export function ClearSensitiveCaches() {
  useEffect(() => {
    if ("caches" in window) {
      void Promise.all(
        SENSITIVE_CACHE_NAMES.map((cacheName) => window.caches.delete(cacheName)),
      );
    }

    // Production builds replace the worker with the current policy. During
    // local development, unregister an older production worker so it cannot
    // keep caching assessment responses behind the disabled PWA plugin.
    if (process.env.NODE_ENV === "development" && "serviceWorker" in navigator) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())));
    }
  }, []);

  return null;
}
