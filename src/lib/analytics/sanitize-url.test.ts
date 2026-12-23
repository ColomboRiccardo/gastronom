import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isSensitivePath, sanitizeTrackingUrl } from "./sanitize-url";

const ORIGIN = "https://www.gastronomsanremo.com";

describe("sanitizeTrackingUrl", () => {
  it("strips URL fragments", () => {
    const cleaned = sanitizeTrackingUrl(`${ORIGIN}/products#access_token=secret`, ORIGIN);
    assert.equal(cleaned.includes("access_token"), false);
    assert.equal(cleaned.includes("#"), false);
  });

  it("drops the query string on checkout success, including locale prefixes", () => {
    const cleaned = sanitizeTrackingUrl(
      `${ORIGIN}/it/checkout/success?session_id=cs_test_123`,
      ORIGIN,
    );
    assert.equal(cleaned, `${ORIGIN}/it/checkout/success`);
  });

  it("drops auth callback and login query values", () => {
    assert.equal(
      sanitizeTrackingUrl(`${ORIGIN}/auth/callback?code=pkce-code&next=/account`, ORIGIN),
      `${ORIGIN}/auth/callback`,
    );
    assert.equal(
      sanitizeTrackingUrl(`${ORIGIN}/login?error=auth`, ORIGIN),
      `${ORIGIN}/login`,
    );
  });

  it("strips sensitive params on ordinary pages and keeps harmless ones", () => {
    const cleaned = sanitizeTrackingUrl(
      `${ORIGIN}/products?category=vodka&session_id=cs_test_123&email=a@b.c`,
      ORIGIN,
    );
    assert.equal(cleaned.includes("session_id"), false);
    assert.equal(cleaned.includes("email="), false);
    assert.equal(cleaned.includes("category=vodka"), true);
  });
});

describe("isSensitivePath", () => {
  it("matches localized account and checkout routes", () => {
    assert.equal(isSensitivePath("/account"), true);
    assert.equal(isSensitivePath("/ru/reset-password"), true);
    assert.equal(isSensitivePath("/fr/checkout/cancel"), true);
    assert.equal(isSensitivePath("/products"), false);
  });
});
