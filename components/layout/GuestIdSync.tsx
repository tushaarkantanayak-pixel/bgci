"use client";

import { useEffect } from "react";
import axios from "axios";

const STORAGE_KEY = "bluebuff_guest_id";
const HEADER_NAME = "x-guest-id";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getStoredGuestId(): string | null {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val && UUID_REGEX.test(val) ? val : null;
  } catch {
    return null;
  }
}

function setStoredGuestId(guestId: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, guestId);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function applyGuestHeader(guestId: string) {
  axios.defaults.headers.common[HEADER_NAME] = guestId;
}

export default function GuestIdSync() {
  useEffect(() => {
    let activeGuestId = getStoredGuestId();
    if (activeGuestId) {
      applyGuestHeader(activeGuestId);
    }

    // Ensure same-origin fetch('/api/...') calls also carry x-guest-id
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const currentId = activeGuestId || getStoredGuestId();
      if (currentId) {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url;

        const isSameOriginApi =
          url.startsWith("/api/") || url.startsWith(`${window.location.origin}/api/`);

        if (isSameOriginApi) {
          const headers = new Headers(
            init?.headers || (input instanceof Request ? input.headers : undefined)
          );
          if (!headers.has(HEADER_NAME)) {
            headers.set(HEADER_NAME, currentId);
          }
          return originalFetch(input, { ...init, headers });
        }
      }
      return originalFetch(input, init);
    };

    // Sync with server so httpOnly cookie and localStorage always match
    const syncHeaders: Record<string, string> = {};
    if (activeGuestId) {
      syncHeaders[HEADER_NAME] = activeGuestId;
    }

    originalFetch("/api/guest", {
      method: "GET",
      headers: syncHeaders,
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.guestId && UUID_REGEX.test(data.guestId)) {
          activeGuestId = data.guestId;
          setStoredGuestId(data.guestId);
          applyGuestHeader(data.guestId);
        }
      })
      .catch(() => {
        // Non-fatal: next API call will retry or fall back
      });

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  return null;
}
