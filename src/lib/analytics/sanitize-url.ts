import { splitLocaleFromPath } from "../i18n/locale-path";

const SENSITIVE_PATHS = [
  "/account",
  "/login",
  "/signup",
  "/auth/callback",
  "/reset-password",
  "/forgot-password",
  "/checkout/success",
  "/checkout/cancel",
];

const SENSITIVE_PARAMS = [
  "session_id",
  "code",
  "token",
  "token_hash",
  "access_token",
  "refresh_token",
  "type",
  "error",
  "error_description",
  "error_code",
  "state",
  "email",
  "phone",
  "next",
];

function stripLocale(pathname: string): string {
  return splitLocaleFromPath(pathname).pathname;
}

export function isSensitivePath(pathname: string): boolean {
  const path = stripLocale(pathname);
  return SENSITIVE_PATHS.some((base) => path === base || path.startsWith(`${base}/`));
}

export function sanitizeTrackingUrl(
  raw: string,
  origin = "https://www.gastronomsanremo.com",
): string {
  try {
    const url = new URL(raw, origin);
    url.hash = "";

    if (isSensitivePath(url.pathname)) {
      url.search = "";
      return url.toString();
    }

    for (const key of SENSITIVE_PARAMS) {
      url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return origin;
  }
}
