export const ALLOWED_HOSTNAME = 'mosque.widirustudio.com';
export const ALLOWED_PATH_PREFIX = '';

export interface DomainAccessResult {
  allowed: boolean;
  reason: 'official_host' | 'dev_bypass' | 'local_preview_bypass' | 'unauthorized_domain';
  hostname: string;
  pathname: string;
}

export function evaluateDomainAccess(
  hostname: string,
  pathname: string,
  isDev: boolean,
  allowLocalPreview: boolean,
): DomainAccessResult {
  if (isDev) {
    return {
      allowed: true,
      reason: 'dev_bypass',
      hostname,
      pathname,
    };
  }

  if (allowLocalPreview) {
    return {
      allowed: true,
      reason: 'local_preview_bypass',
      hostname,
      pathname,
    };
  }

  const isValidOfficial = hostname === ALLOWED_HOSTNAME;
  const isValidLegacy = hostname === 'widiru83.github.io' && pathname.startsWith('/mosque-peace');

  if (isValidOfficial || isValidLegacy) {
    return {
      allowed: true,
      reason: 'official_host',
      hostname,
      pathname,
    };
  }

  return {
    allowed: false,
    reason: 'unauthorized_domain',
    hostname,
    pathname,
  };
}

export function checkCurrentDomainAccess(): DomainAccessResult {
  const hostname = window.location.hostname;
  const pathname = window.location.pathname;
  const isDev = Boolean(import.meta.env.DEV);
  const allowLocalPreview = import.meta.env.VITE_ALLOW_LOCAL_PREVIEW === 'true';

  return evaluateDomainAccess(hostname, pathname, isDev, allowLocalPreview);
}
