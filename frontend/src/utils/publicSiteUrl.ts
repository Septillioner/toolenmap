const CAPACITOR_LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1']);
const CAPACITOR_LOCALHOST_PROTOCOLS = new Set(['https:', 'capacitor:', 'ionic:']);

/**
 * Absolute HTTPS origin used for shareable view links. Capacitor WebViews run
 * on https://localhost / capacitor://localhost — those must never appear in
 * shared URLs. Prefer VITE_PUBLIC_SITE_URL; fall back to window.location when
 * the page is already served from a public host.
 */
export const resolvePublicSiteOrigin = (): string => {
    const configured = import.meta.env.VITE_PUBLIC_SITE_URL?.trim();
    if (configured) {
        try {
            return new URL(configured).origin;
        } catch {
            // Fall through to window origin.
        }
    }
    if (typeof window === 'undefined') {
        return '';
    }
    const { protocol, hostname, origin } = window.location;
    const isCapacitorLocalhost = CAPACITOR_LOCALHOST_PROTOCOLS.has(protocol)
        && CAPACITOR_LOCALHOST_HOSTS.has(hostname);
    if (isCapacitorLocalhost) {
        return '';
    }
    return origin;
};

export const buildPublicHref = (pathname: string, search: string, hash = ''): string => {
    const origin = resolvePublicSiteOrigin();
    const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
    const normalizedSearch = search.startsWith('?') || search.length === 0
        ? search
        : `?${search}`;
    if (!origin) {
        return `${normalizedPath}${normalizedSearch}${hash}`;
    }
    return `${origin}${normalizedPath}${normalizedSearch}${hash}`;
};
