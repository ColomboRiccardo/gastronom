import type { Metadata } from "next";

import LegalPageShell, { LegalSection } from "@/components/LegalPageShell";
import CookiePreferencesLink from "@/components/CookiePreferencesLink";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "How Gastronom uses cookies and similar technologies on this website.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return (
    <LegalPageShell title="Cookie Policy" updatedAt="21 December 2026">
      <LegalSection title="1. What cookies are">
        <p>
          Cookies are small text files stored on your device. We also use similar storage such as
          browser <code className="text-foreground">localStorage</code> for cart and consent
          preferences.
        </p>
      </LegalSection>

      <LegalSection title="2. How we use them">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-semibold text-foreground">Category</th>
                <th className="py-2 pr-3 font-semibold text-foreground">Purpose</th>
                <th className="py-2 font-semibold text-foreground">Consent?</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border/60 align-top">
                <td className="py-2 pr-3 text-foreground">Necessary</td>
                <td className="py-2 pr-3">
                  Login session (Supabase Auth), security, cart/wishlist needed to shop, storing
                  your cookie choice.
                </td>
                <td className="py-2">No (required)</td>
              </tr>
              <tr className="border-b border-border/60 align-top">
                <td className="py-2 pr-3 text-foreground">Preferences</td>
                <td className="py-2 pr-3">
                  Remember the language you chose across visits. Changing language still works for
                  the current visit without this consent. Localized URLs do not depend on it.
                </td>
                <td className="py-2">Yes</td>
              </tr>
              <tr className="border-b border-border/60 align-top">
                <td className="py-2 pr-3 text-foreground">Analytics</td>
                <td className="py-2 pr-3">
                  Measure traffic and improve the site with Google Analytics 4, loaded through
                  Google Tag Manager. No analytics script, analytics cookie, or Google tracking
                  request is made unless you allow this category.
                </td>
                <td className="py-2">Yes</td>
              </tr>
              <tr className="align-top">
                <td className="py-2 pr-3 text-foreground">Marketing</td>
                <td className="py-2 pr-3">
                  Reserved for promotional tracking or newsletters if those tools are added later.
                  Advertising tags are not loaded on this shop today, even if you allow this
                  category. Off by default.
                </td>
                <td className="py-2">Yes</td>
              </tr>
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection title="3. Manage your choices">
        <p>
          You can change your mind anytime via the banner controls or this button:{" "}
          <CookiePreferencesLink />.
        </p>
        <p>
          You can also clear cookies and site data in your browser settings. That will reset your
          consent choice and may sign you out.
        </p>
        <p>
          If you withdraw analytics consent, we update Google Consent Mode so analytics storage is
          denied, stop sending further analytics events, and remove Google Analytics cookies we can
          reach from this site (including <code className="text-foreground">_ga</code>,{" "}
          <code className="text-foreground">_ga_*</code>, <code className="text-foreground">_gid</code>{" "}
          and <code className="text-foreground">_gat</code>). The page then reloads so previously
          loaded Google scripts stop running. Login, cart, and checkout keep working. You can grant
          analytics consent again later.
        </p>
      </LegalSection>

      <LegalSection title="4. Third parties">
        <p>
          Payment is handled by Stripe on their pages/infrastructure. Authentication and database
          sessions are handled by Supabase. Those providers may set their own technical cookies
          needed to provide the service.
        </p>
        <p>
          If you allow analytics, Google Tag Manager loads the Google Analytics 4 tag for this
          shop. Google may then set analytics cookies and receive usage data such as pages viewed.
          We do not load Google Tag Manager, Google Analytics, or Google advertising tags before
          analytics consent. We also do not install a separate Google Analytics script alongside
          Tag Manager.
        </p>
      </LegalSection>

      <LegalSection title="5. Retention and updates">
        <p>
          Necessary cookies last for the session or as long as required to keep you signed in and
          protect the shop. Your consent choice is stored in the browser until you clear site data
          or change settings. Language is remembered across visits only if you allow preferences.
          Google Analytics cookie lifetimes follow the settings of the Analytics property; we do
          not set those durations in this website. If we add marketing tools later, we will only
          load them after the matching consent, and we will update this page to name those tools.
        </p>
        <p>
          We may revise this Cookie Policy when our practices or the law change. The date at the top
          of the page shows the latest update. Continued use of the site after a change means you
          accept the revised policy for necessary cookies; optional categories still need your
          consent.
        </p>
      </LegalSection>

      <LegalSection title="6. Your rights and contact">
        <p>
          Under the GDPR you can access, correct, or delete personal data tied to your account, and
          you can withdraw optional cookie consent at any time without affecting the shop’s essential
          functions. For requests about cookies or privacy, contact us at the shop address on our{" "}
          <a href="/about" className="text-primary hover:underline">
            About
          </a>{" "}
          page or through the contact details shown in the site footer.
        </p>
        <p>
          For personal data beyond cookies, see our{" "}
          <a href="/privacy" className="text-primary hover:underline">
            Privacy Policy
          </a>
          .
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
