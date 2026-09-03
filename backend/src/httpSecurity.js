const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_GENERAL_PER_MINUTE = 120;
const RATE_LIMIT_SATELLITE_PER_MINUTE = 60;
// The star snapshot is one immutable download per catalog generation; search is
// debounced per keystroke, so the shared budget leans towards the search path.
const RATE_LIMIT_STAR_PER_MINUTE = 60;
const RATE_LIMIT_GEOIP_PER_MINUTE = 20;
const RATE_LIMIT_ADMIN_LOGIN_PER_MINUTE = 10;
const RATE_LIMIT_ADMIN_PASSWORD_CHANGE_PER_MINUTE = 5;
const NODE_ENV_DEVELOPMENT = 'development';
const TRUST_PROXY_ENABLED_VALUE = '1';

const RATE_LIMIT_MESSAGE = { error: 'Too many requests' };

function parseCorsOrigins(rawValue) {
    if (typeof rawValue !== 'string' || rawValue.trim() === '') {
        return [];
    }
    return rawValue
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);
}

function isDevelopmentNodeEnv() {
    return process.env.NODE_ENV === NODE_ENV_DEVELOPMENT;
}

function createRateLimiter(limit) {
    return rateLimit({
        windowMs: RATE_LIMIT_WINDOW_MS,
        limit,
        standardHeaders: true,
        legacyHeaders: false,
        message: RATE_LIMIT_MESSAGE,
        skip: () => isDevelopmentNodeEnv(),
    });
}

function applyTrustProxy(app) {
    if (process.env.TRUST_PROXY === TRUST_PROXY_ENABLED_VALUE) {
        app.set('trust proxy', 1);
    }
}

function applyHttpSecurity(app) {
    applyTrustProxy(app);

    app.use(helmet({
        contentSecurityPolicy: false,
        hsts: false,
    }));

    const allowedOrigins = parseCorsOrigins(process.env.CORS_ORIGINS);
    if (allowedOrigins.length === 0) {
        // Same-origin proxy: do not reflect arbitrary Origin headers.
        // Capacitor WebViews (https://localhost / capacitor://localhost) need an
        // explicit CORS_ORIGINS allowlist when the API is on a separate host.
        app.use(cors({ origin: false }));
    } else {
        const allowedSet = new Set(allowedOrigins);
        app.use(cors({
            origin(origin, callback) {
                if (!origin || allowedSet.has(origin)) {
                    callback(null, true);
                    return;
                }
                callback(null, false);
            },
        }));
    }
}

const generalApiRateLimit = createRateLimiter(RATE_LIMIT_GENERAL_PER_MINUTE);
const satelliteRateLimit = createRateLimiter(RATE_LIMIT_SATELLITE_PER_MINUTE);
const starRateLimit = createRateLimiter(RATE_LIMIT_STAR_PER_MINUTE);
const geoipRateLimit = createRateLimiter(RATE_LIMIT_GEOIP_PER_MINUTE);
const adminLoginRateLimit = createRateLimiter(RATE_LIMIT_ADMIN_LOGIN_PER_MINUTE);
const adminPasswordChangeRateLimit = createRateLimiter(RATE_LIMIT_ADMIN_PASSWORD_CHANGE_PER_MINUTE);

module.exports = {
    applyHttpSecurity,
    generalApiRateLimit,
    satelliteRateLimit,
    starRateLimit,
    geoipRateLimit,
    adminLoginRateLimit,
    adminPasswordChangeRateLimit,
};
