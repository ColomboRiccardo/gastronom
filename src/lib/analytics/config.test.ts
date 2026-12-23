import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { getGtmPublicConfig, isValidGtmId } from "./config";

const KEYS = ["NEXT_PUBLIC_GTM_ID", "NEXT_PUBLIC_GTM_ENABLED", "VERCEL_ENV"] as const;
const snapshot = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));

function restoreEnv() {
  for (const key of KEYS) {
    const value = snapshot[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(restoreEnv);

describe("isValidGtmId", () => {
  it("accepts a GTM container id", () => {
    assert.equal(isValidGtmId("GTM-PFHBXN5F"), true);
  });

  it("rejects empty, analytics ids and junk", () => {
    assert.equal(isValidGtmId(""), false);
    assert.equal(isValidGtmId("G-F0PENYJWN9"), false);
    assert.equal(isValidGtmId("gtm-pfhbxn5f"), false);
    assert.equal(isValidGtmId(null), false);
  });
});

describe("getGtmPublicConfig", () => {
  it("disables tracking when the id is missing", () => {
    delete process.env.NEXT_PUBLIC_GTM_ID;
    process.env.VERCEL_ENV = "production";
    assert.deepEqual(getGtmPublicConfig(), { containerId: "", enabled: false });
  });

  it("disables tracking in local and preview by default", () => {
    process.env.NEXT_PUBLIC_GTM_ID = "GTM-PFHBXN5F";
    delete process.env.NEXT_PUBLIC_GTM_ENABLED;
    delete process.env.VERCEL_ENV;
    assert.equal(getGtmPublicConfig().enabled, false);

    process.env.VERCEL_ENV = "preview";
    assert.equal(getGtmPublicConfig().enabled, false);
  });

  it("enables tracking on Vercel production when the id is valid", () => {
    process.env.NEXT_PUBLIC_GTM_ID = "GTM-PFHBXN5F";
    delete process.env.NEXT_PUBLIC_GTM_ENABLED;
    process.env.VERCEL_ENV = "production";
    assert.deepEqual(getGtmPublicConfig(), {
      containerId: "GTM-PFHBXN5F",
      enabled: true,
    });
  });

  it("honours the explicit enable and disable flags", () => {
    process.env.NEXT_PUBLIC_GTM_ID = "GTM-PFHBXN5F";
    process.env.VERCEL_ENV = "preview";
    process.env.NEXT_PUBLIC_GTM_ENABLED = "true";
    assert.equal(getGtmPublicConfig().enabled, true);

    process.env.VERCEL_ENV = "production";
    process.env.NEXT_PUBLIC_GTM_ENABLED = "false";
    assert.equal(getGtmPublicConfig().enabled, false);
  });
});
