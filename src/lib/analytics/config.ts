const GTM_ID_PATTERN = /^GTM-[A-Z0-9]+$/;

export interface GtmPublicConfig {
  containerId: string;
  enabled: boolean;
}

export function isValidGtmId(id: string | undefined | null): boolean {
  return Boolean(id && GTM_ID_PATTERN.test(id.trim()));
}

/**
 * Server-side gate. Preview and local stay off unless NEXT_PUBLIC_GTM_ENABLED
 * is explicitly "true". VERCEL_ENV is the reliable production signal: both
 * Preview and Production run NODE_ENV=production.
 */
export function getGtmPublicConfig(): GtmPublicConfig {
  const containerId = process.env.NEXT_PUBLIC_GTM_ID?.trim() ?? "";
  if (!isValidGtmId(containerId)) {
    return { containerId: "", enabled: false };
  }

  const flag = process.env.NEXT_PUBLIC_GTM_ENABLED?.trim().toLowerCase();
  if (flag === "false") return { containerId: "", enabled: false };
  if (flag === "true") return { containerId, enabled: true };

  const vercelEnv = process.env.VERCEL_ENV;
  if (vercelEnv === "production") return { containerId, enabled: true };

  return { containerId: "", enabled: false };
}
