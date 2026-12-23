import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_PREFERENCES, ACCEPT_ALL_PREFERENCES } from "../cookies/consent";
import {
  DEFAULT_GOOGLE_CONSENT,
  googleConsentFromPreferences,
  shouldLoadGtm,
} from "./consent";

describe("googleConsentFromPreferences", () => {
  it("defaults optional signals to denied and security to granted", () => {
    assert.deepEqual(DEFAULT_GOOGLE_CONSENT, {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      personalization_storage: "denied",
      functionality_storage: "denied",
      security_storage: "granted",
    });
  });

  it("grants analytics_storage only when analytics is accepted", () => {
    const granted = googleConsentFromPreferences({
      ...DEFAULT_PREFERENCES,
      analytics: true,
    });
    assert.equal(granted.analytics_storage, "granted");
    assert.equal(granted.ad_storage, "denied");
    assert.equal(granted.ad_user_data, "denied");
    assert.equal(granted.ad_personalization, "denied");
  });

  it("keeps advertising signals denied even when marketing is accepted", () => {
    const mapped = googleConsentFromPreferences({
      ...DEFAULT_PREFERENCES,
      marketing: true,
    });
    assert.equal(mapped.analytics_storage, "denied");
    assert.equal(mapped.ad_storage, "denied");
    assert.equal(mapped.ad_user_data, "denied");
    assert.equal(mapped.ad_personalization, "denied");
    assert.equal(shouldLoadGtm({ ...DEFAULT_PREFERENCES, marketing: true }), false);
  });

  it("grants functionality_storage for preferences, not personalization", () => {
    const mapped = googleConsentFromPreferences({
      ...DEFAULT_PREFERENCES,
      preferences: true,
    });
    assert.equal(mapped.functionality_storage, "granted");
    assert.equal(mapped.personalization_storage, "denied");
  });

  it("maps accept-all without turning on ads", () => {
    const mapped = googleConsentFromPreferences(ACCEPT_ALL_PREFERENCES);
    assert.equal(mapped.analytics_storage, "granted");
    assert.equal(mapped.functionality_storage, "granted");
    assert.equal(mapped.ad_storage, "denied");
    assert.equal(shouldLoadGtm(ACCEPT_ALL_PREFERENCES), true);
  });

  it("does not load GTM without a stored decision", () => {
    assert.equal(shouldLoadGtm(null), false);
    assert.equal(shouldLoadGtm(undefined), false);
  });
});
