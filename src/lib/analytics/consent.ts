import { type CookiePreferences } from "../cookies/consent";

export type ConsentSignal = "granted" | "denied";

export interface GoogleConsentState {
  analytics_storage: ConsentSignal;
  ad_storage: ConsentSignal;
  ad_user_data: ConsentSignal;
  ad_personalization: ConsentSignal;
  personalization_storage: ConsentSignal;
  functionality_storage: ConsentSignal;
  security_storage: ConsentSignal;
}

export const DEFAULT_GOOGLE_CONSENT: GoogleConsentState = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  personalization_storage: "denied",
  functionality_storage: "denied",
  security_storage: "granted",
};

/**
 * Maps the shop's cookie categories to Consent Mode v2.
 *
 * Marketing stays denied: the current banner wording covers "promotional
 * emails or ads if we add them later" and does not disclose ad_user_data or
 * personalized advertising. Preferences only unlock language storage, which
 * is functionality, not ads personalization.
 */
export function googleConsentFromPreferences(
  preferences: CookiePreferences | null | undefined,
): GoogleConsentState {
  const analytics = Boolean(preferences?.analytics);
  const prefs = Boolean(preferences?.preferences);

  return {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    personalization_storage: "denied",
    functionality_storage: prefs ? "granted" : "denied",
    security_storage: "granted",
  };
}

export function shouldLoadGtm(preferences: CookiePreferences | null | undefined): boolean {
  return Boolean(preferences?.analytics);
}
