export { getGtmPublicConfig, isValidGtmId, type GtmPublicConfig } from "./config";
export {
  DEFAULT_GOOGLE_CONSENT,
  googleConsentFromPreferences,
  shouldLoadGtm,
  type GoogleConsentState,
} from "./consent";
export { isSensitivePath, sanitizeTrackingUrl } from "./sanitize-url";
export {
  clearAnalyticsCookies,
  configureGtmRuntime,
  isAnalyticsAllowed,
  isGtmRuntimeEnabled,
  loadGtmScript,
  pushAnalyticsEvent,
  queueConsentDefaults,
  updateGoogleConsent,
} from "./gtm";
