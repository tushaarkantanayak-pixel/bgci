"use client";

import { useSyncExternalStore } from "react";
import { SITE_CONFIG } from "@/lib/config";

const noopSubscribe = () => () => {};

/**
 * Resolves the A-ADS unit ID based on the current hostname:
 * - bluebuff.in / www.bluebuff.in -> 2465316
 * - games.bluebuff.in (and default) -> 2462468
 */
export function useHostAdUnitId(explicitUnitId?: string, defaultUnitId = SITE_CONFIG.ads.aadsBannerUnitId): string {
  const hostUnitId = useSyncExternalStore(
    noopSubscribe,
    () => {
      const host = window.location.hostname.toLowerCase();
      return SITE_CONFIG.ads.aadsUnitByHost[host] || defaultUnitId;
    },
    () => defaultUnitId
  );

  return explicitUnitId || hostUnitId;
}
