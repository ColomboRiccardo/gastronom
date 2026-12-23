# Analytics setup (GTM + Consent Mode v2)

This document describes the Google Tag Manager integration on the Gastronom Sanremo storefront.

The existing cookie banner is the only consent source. Google tags use **Basic Consent Mode**: Tag Manager does not load until the visitor grants analytics consent.

This setup does **not** by itself guarantee GDPR compliance. Legal review is still required before launch.

## 1. Architecture overview

1. `src/app/layout.tsx` reads the public GTM config on the server.
2. `CookieConsentProvider` restores the visitor's saved choice from `localStorage` (`gastronom_cookie_consent`).
3. `GoogleTagManager` waits until that restore finishes (`ready`).
4. A local `dataLayer` and `gtag('consent', 'default', …)` queue are created in the browser. This step makes no Google network request.
5. The current cookie choice is mapped to Consent Mode and queued as `gtag('consent', 'update', …)`.
6. `gtm.js` is injected only when analytics consent is granted **and** tracking is enabled for the current environment.
7. GA4 (`G-F0PENYJWN9`) is already configured inside the unpublished GTM container. The site does not load `gtag.js` on its own.

Relevant files:

- `src/lib/analytics/config.ts` — environment gate and container ID validation
- `src/lib/analytics/consent.ts` — Consent Mode mapping
- `src/lib/analytics/gtm.ts` — dataLayer, loader, cookie cleanup, `pushAnalyticsEvent`
- `src/lib/analytics/sanitize-url.ts` — URL redaction
- `src/components/analytics/GoogleTagManager.tsx` — client integration
- `src/context/CookieConsentContext.tsx` — source of truth for consent

## 2. Required environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_GTM_ID` | GTM container ID, for example `GTM-PFHBXN5F`. Empty or invalid values disable tracking. The site still works. |
| `NEXT_PUBLIC_GTM_ENABLED` | Optional override. `true` turns tracking on outside production. `false` turns it off even in production. Leave empty for the default gate. |

Default gate:

- Tracking is **on** only when the container ID is valid **and** `VERCEL_ENV=production`.
- Local `next dev` / `next start` and Vercel Preview stay **off**, even though Preview builds use `NODE_ENV=production`.
- `NODE_ENV` is not used as the production signal.

Do not add `G-F0PENYJWN9` as a separate site script or environment variable.

## 3. Consent mapping

| Shop category | Consent Mode | Notes |
| --- | --- | --- |
| (always) | `security_storage: granted` | Necessary security storage. |
| Analytics accepted | `analytics_storage: granted` | Otherwise denied. |
| Marketing accepted | `ad_storage`, `ad_user_data`, `ad_personalization` stay **denied** | Current banner copy does not disclose Google Ads user data or personalized advertising. |
| Preferences accepted | `functionality_storage: granted` | Used for remembering language. `personalization_storage` stays denied. |
| No decision / rejected | All optional signals denied | GTM is not loaded. |

GTM loads only for analytics consent. Marketing-only consent does not load GA4.

## 4. GTM installation details

- The container ID comes from `NEXT_PUBLIC_GTM_ID`. It is not hardcoded in components.
- The loader injects `https://www.googletagmanager.com/gtm.js?id=…` once, after consent.
- There is no GTM `<noscript>` iframe. That iframe would bypass JavaScript consent.
- There is no `preconnect` / `preload` to Google tracking hosts.
- Consent defaults are queued before the script is inserted.
- Duplicate insertion is blocked with a script element id, a `window` flag, and a React ref.

The official `@next/third-parties` `GoogleTagManager` helper is not used: it loads GTM after hydration without waiting for consent.

## 5. Local and preview testing

Safe local test (hits the real container, so use a non-production GA4 property or DebugView, and do not publish if you only want a dry run):

```bash
# .env.local
NEXT_PUBLIC_GTM_ID=GTM-PFHBXN5F
NEXT_PUBLIC_GTM_ENABLED=true
```

Then:

```bash
npm run dev
```

Preview testing: set the same two variables on the Preview environment in Vercel. Leave Production as `NEXT_PUBLIC_GTM_ID` set and `NEXT_PUBLIC_GTM_ENABLED` empty, so only `VERCEL_ENV=production` enables tracking.

To keep local/preview completely silent, omit the enable flag.

Verify in DevTools:

1. First visit, no choice: no request to `googletagmanager.com` or `google-analytics.com`.
2. Necessary only: still no Google tracking request.
3. Analytics accepted: one `gtm.js` request.
4. Application → Cookies: `_ga` appears only after analytics consent (once the container is published and the GA4 tag fires).

## 6. Production deployment instructions

1. Review this branch; do not merge until the owner accepts the privacy copy and GTM dashboard steps.
2. In Vercel Production, set `NEXT_PUBLIC_GTM_ID=GTM-PFHBXN5F`.
3. Leave `NEXT_PUBLIC_GTM_ENABLED` unset in Production.
4. Confirm Preview does **not** have `NEXT_PUBLIC_GTM_ENABLED=true` unless you are deliberately testing.
5. Deploy only after GTM/GA4 manual configuration below is done.
6. Publish the GTM container only when you intend production measurement to start. This repository change does not publish GTM.

## 7. Google Tag Manager configuration requirements

Do these in the GTM UI. Do not assume they are already done. The container has not been published as part of this work.

Required before relying on production data:

1. Enable **Consent Mode** in the container (Admin → Container Settings).
2. Keep the existing tag **Google Tag - GA4 - Gastronom** (`G-F0PENYJWN9`) on **Initialization - All Pages**.
3. Set that tag's consent requirements so it needs `analytics_storage`.
4. Do **not** add Google Ads, Meta Pixel, or other advertising tags in this phase.
5. Confirm there is no second GA4 Configuration / Google tag for the same measurement ID.

### Future advertising tags

Before adding Ads or loading GTM for marketing-only visitors:

1. Update the cookie banner and policies so they explicitly cover ad storage, ad user data, and personalized advertising.
2. Change `googleConsentFromPreferences` so those signals can become `granted`.
3. Decide whether GTM should load on marketing consent without analytics. Today it does not.
4. Re-test Consent Mode in Tag Assistant.

## 8. Google Tag Assistant testing procedure

1. Enable tracking in a non-production environment as in section 5.
2. Open [Tag Assistant](https://tagassistant.google.com/) and connect to the local or preview URL.
3. Load the site with no consent: the container should not appear.
4. Accept analytics: the container should load once.
5. Check Consent Mode: default denied, then `analytics_storage` granted. Ad signals should remain denied.
6. Navigate client-side between home, categories, collections, products, and cart. Each eligible navigation should produce one page view if GA4 enhanced measurement is on.
7. Withdraw analytics: Consent Mode should show analytics denied. After reload, GTM should not load.

## 9. GA4 DebugView testing procedure

1. In GA4 Admin, open DebugView.
2. Browse with Tag Assistant connected, or install the Google Analytics Debugger extension.
3. Accept analytics and confirm events such as `page_view` arrive.
4. Confirm DebugView does **not** show `session_id`, auth `code`, or password-recovery tokens in page URLs.
5. Production DebugView should stay quiet for Preview/local traffic unless you enabled the test flag.

## 10. How to verify cookies and network requests

Chrome DevTools:

- **Network**: filter `gtm.js`, `google-analytics.com`, `analytics.google.com`, `googletagmanager.com`.
- **Application → Cookies**: look for `_ga`, `_ga_*`, `_gid`, `_gat`.
- **Application → Local Storage**: `gastronom_cookie_consent` and, only with preferences consent, `app-language`.

Expected:

| Visit | GTM request | GA cookies |
| --- | --- | --- |
| First visit, banner ignored | No | No |
| Necessary only | No | No |
| Analytics only | Yes, once | Possible after the GA4 tag fires |
| Marketing only | No | No |
| Withdraw analytics | Stops after reload | Analytics cookies cleared where the browser allows |

## 11. How to configure future ecommerce events

Do not send ecommerce events until the next phase.

Use:

```ts
import { pushAnalyticsEvent } from "@/lib/analytics";

pushAnalyticsEvent("add_to_cart", {
  currency: "EUR",
  value: 12.5,
  items: [/* GA4 item objects, no names/emails/phones */],
});
```

`pushAnalyticsEvent`:

- no-ops on the server
- no-ops when tracking is disabled
- no-ops without analytics consent
- no-ops if GTM is not loaded
- does not queue or replay events from before consent
- never throws if GTM is missing

Planned events: `view_item_list`, `select_item`, `view_item`, `add_to_cart`, `remove_from_cart`, `view_cart`, `add_to_wishlist`, `begin_checkout`, `add_shipping_info`, `purchase`, `refund`.

Create matching GTM triggers only after those calls exist. Do not send customer names, emails, phone numbers, addresses, auth tokens, or Stripe session IDs in event parameters.

## 12. How to disable tracking safely

Any of these disables the loader without breaking the shop:

- Remove or empty `NEXT_PUBLIC_GTM_ID`
- Set `NEXT_PUBLIC_GTM_ENABLED=false`
- Leave the enable flag empty outside Vercel Production

Then redeploy. Visitors can still use the cookie banner; it simply has no Google script to load.

## 13. Known limitations and outstanding work

- Ecommerce events are not implemented.
- GTM is not loaded for marketing-only consent.
- Advertising Consent Mode signals stay denied until the banner discloses those purposes.
- Removing a script tag cannot unload GTM/GA already executed; withdrawal reloads the page after saving the new choice.
- First-party cookie deletion cannot remove cookies Google sets on `google.com`.
- GA4 enhanced measurement may still read `location.href` unless the Google tag uses the sanitized `page_location` (see section 14).
- Language is remembered across visits only with preferences consent. Prefixed URLs still select the language.
- Legal pages still contain placeholder company/contact details that the owner must replace. This work did not invent those details.
- Cookie and privacy pages are English-only, matching the current site.

## 14. Manual configuration in Google Analytics and Tag Manager

Required dashboard work (not done by this repository):

1. **GTM Consent Mode** enabled; GA4 tag requires `analytics_storage`.
2. **GA4 Enhanced Measurement**: keep page views; turn **on** "Page changes based on browser history events" so App Router navigations are counted. The site does **not** send manual `page_view` events.
3. **GA4 Enhanced Measurement**: turn **off** form interactions. Login, signup, account, and checkout forms can contain personal data.
4. **GA4 / GTM page location**: set the Google tag to use a Data Layer or custom JavaScript `page_location` that matches the sanitized value the site writes with `gtag('set', { page_location, page_referrer })`. Without this, automatic collection may still see raw URLs such as `/checkout/success?session_id=…`.
5. **GA4 data redaction**: redact query keys `session_id`, `code`, `token`, `token_hash`, `access_token`, `refresh_token`, `email`.
6. **GA4 data retention**: choose a retention period in the property. The privacy policy currently points to that setting rather than inventing a duration.
7. **Google tag / Consent Mode**: confirm ads signals remain denied.
8. Publish the GTM container only when ready for production measurement.

If enhanced measurement history tracking is left off, client-side navigations will not be counted, because this implementation does not emit fallback `page_view` events.

## 15. Rollback procedure

1. Set `NEXT_PUBLIC_GTM_ENABLED=false` in Vercel Production and redeploy, **or** revert/unmerge `feature/gtm-consent-mode`.
2. Optionally unpublish the GTM container or pause the GA4 tag.
3. Cookie banner, cart, login, and checkout continue to work without GTM.
4. Visitors who already accepted analytics may still have `_ga` cookies until they expire or are cleared in the browser. The withdrawn-consent path deletes the first-party copies the shop can reach.

Do not merge this branch, deploy it to production, or publish GTM until the owner has reviewed the privacy text and completed the dashboard steps above.
