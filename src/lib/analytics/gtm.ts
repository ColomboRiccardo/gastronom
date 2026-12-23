import { type CookiePreferences } from "../cookies/consent";
import { isValidGtmId } from "./config";
import {
  DEFAULT_GOOGLE_CONSENT,
  googleConsentFromPreferences,
  shouldLoadGtm,
} from "./consent";
import { sanitizeTrackingUrl } from "./sanitize-url";

const GTM_SCRIPT_ID = "gastronom-gtm";

let runtimeEnabled = false;
let runtimeContainerId = "";
let analyticsAllowed = false;
let consentDefaultsQueued = false;

function canUseDom(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function ensureDataLayer(): unknown[] {
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag() {
      // Consent Mode expects the Arguments object, not a rest array.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }
  return window.dataLayer;
}

export function configureGtmRuntime(enabled: boolean, containerId: string) {
  const valid = isValidGtmId(containerId);
  runtimeEnabled = enabled && valid;
  runtimeContainerId = runtimeEnabled ? containerId.trim() : "";
  if (!runtimeEnabled) {
    analyticsAllowed = false;
  }
}

export function isGtmRuntimeEnabled(): boolean {
  return runtimeEnabled;
}

export function isAnalyticsAllowed(): boolean {
  return runtimeEnabled && analyticsAllowed;
}

export function queueConsentDefaults() {
  if (!canUseDom() || consentDefaultsQueued) return;
  ensureDataLayer();
  window.gtag!("consent", "default", {
    ...DEFAULT_GOOGLE_CONSENT,
    wait_for_update: 500,
  });
  consentDefaultsQueued = true;
}

export function updateGoogleConsent(preferences: CookiePreferences | null) {
  if (!canUseDom()) return;
  queueConsentDefaults();
  analyticsAllowed = shouldLoadGtm(preferences);
  window.gtag!("consent", "update", googleConsentFromPreferences(preferences));
}

export function syncSanitizedPageLocation() {
  if (!canUseDom()) return;
  queueConsentDefaults();
  const pageLocation = sanitizeTrackingUrl(window.location.href, window.location.origin);
  const referrer = document.referrer
    ? sanitizeTrackingUrl(document.referrer, window.location.origin)
    : "";
  window.gtag!("set", {
    page_location: pageLocation,
    page_referrer: referrer,
  });
}

export function loadGtmScript(containerId: string): Promise<void> {
  if (!canUseDom()) return Promise.resolve();
  if (!runtimeEnabled || containerId !== runtimeContainerId) return Promise.resolve();
  if (!isValidGtmId(containerId)) return Promise.resolve();
  if (document.getElementById(GTM_SCRIPT_ID) || window.__gastronomGtmLoaded) {
    window.__gastronomGtmLoaded = true;
    return Promise.resolve();
  }

  queueConsentDefaults();
  syncSanitizedPageLocation();
  window.dataLayer!.push({ "gtm.start": Date.now(), event: "gtm.js" });

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.id = GTM_SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
    script.onload = () => {
      window.__gastronomGtmLoaded = true;
      resolve();
    };
    script.onerror = () => {
      // Blocked by the browser or the network: the shop keeps working.
      script.remove();
      resolve();
    };
    document.head.appendChild(script);
  });
}

export function wasGtmLoaded(): boolean {
  if (!canUseDom()) return false;
  return Boolean(window.__gastronomGtmLoaded || document.getElementById(GTM_SCRIPT_ID));
}

const ANALYTICS_COOKIE = /^(_ga|_gid|_gat)(_|$)/;

function expireCookie(name: string, domain?: string) {
  const parts = [`${name}=`, "expires=Thu, 01 Jan 1970 00:00:00 GMT", "path=/"];
  if (domain) parts.push(`domain=${domain}`);
  document.cookie = parts.join("; ");
}

export function clearAnalyticsCookies() {
  if (!canUseDom()) return;

  const names = document.cookie
    .split(";")
    .map((part) => part.trim().split("=")[0])
    .filter((name) => ANALYTICS_COOKIE.test(name));

  const host = window.location.hostname;
  const domains = new Set<string | undefined>([undefined, host, `.${host}`]);
  if (host.startsWith("www.")) {
    const bare = host.slice(4);
    domains.add(bare);
    domains.add(`.${bare}`);
  }

  for (const name of names) {
    for (const domain of domains) {
      expireCookie(name, domain);
    }
  }
}

export function pushAnalyticsEvent(
  eventName: string,
  parameters: Record<string, unknown> = {},
) {
  if (!canUseDom()) return;
  if (!eventName) return;
  if (!isAnalyticsAllowed()) return;
  if (!wasGtmLoaded()) return;

  ensureDataLayer();
  window.dataLayer!.push({
    event: eventName,
    ...parameters,
  });
}
