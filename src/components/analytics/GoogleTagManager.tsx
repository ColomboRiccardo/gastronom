"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { useCookieConsent } from "@/context/CookieConsentContext";
import { shouldLoadGtm } from "@/lib/analytics/consent";
import {
  clearAnalyticsCookies,
  configureGtmRuntime,
  loadGtmScript,
  queueConsentDefaults,
  syncSanitizedPageLocation,
  updateGoogleConsent,
  wasGtmLoaded,
} from "@/lib/analytics/gtm";

interface GoogleTagManagerProps {
  enabled: boolean;
  containerId: string;
}

export default function GoogleTagManager({ enabled, containerId }: GoogleTagManagerProps) {
  const { ready, consent } = useCookieConsent();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const loadedOnce = useRef(false);
  const previousAnalytics = useRef<boolean | null>(null);

  useEffect(() => {
    configureGtmRuntime(enabled, containerId);
    if (!enabled) return;
    queueConsentDefaults();
  }, [enabled, containerId]);

  useEffect(() => {
    if (!enabled || !ready) return;

    const preferences = consent?.preferences ?? null;
    updateGoogleConsent(preferences);
    syncSanitizedPageLocation();

    const analyticsOn = shouldLoadGtm(preferences);
    const previouslyOn = previousAnalytics.current;
    previousAnalytics.current = analyticsOn;

    if (!analyticsOn) {
      clearAnalyticsCookies();
      // Removing a script tag does not unload GTM/GA already in memory.
      // Consent is already saved, so a reload keeps cart, session and route.
      if (previouslyOn === true && wasGtmLoaded()) {
        window.location.reload();
      }
      return;
    }

    if (loadedOnce.current || wasGtmLoaded()) {
      loadedOnce.current = true;
      return;
    }

    loadedOnce.current = true;
    void loadGtmScript(containerId);
  }, [enabled, ready, consent, containerId]);

  useEffect(() => {
    if (!enabled || !ready || !shouldLoadGtm(consent?.preferences)) return;
    syncSanitizedPageLocation();
  }, [enabled, ready, consent, pathname, searchParams]);

  return null;
}
