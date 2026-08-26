const geoip = require('geoip-lite');

const LOCALHOST_ADDRESSES = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);

const normalizeIp = (value) => {
    if (typeof value !== 'string' || value.trim() === '') {
        return null;
    }
    const trimmed = value.trim();
    // Express may give IPv4-mapped IPv6 (:ffff:x.x.x.x).
    if (trimmed.startsWith('::ffff:')) {
        return trimmed.slice('::ffff:'.length);
    }
    return trimmed;
};

exports.getGeoIP = (req, res) => {
    try {
        // Client IP only — never accept ?ip= (open proxy). With TRUST_PROXY=1,
        // Express sets req.ip from X-Forwarded-For; otherwise socket address.
        const ip = normalizeIp(req.ip) || normalizeIp(req.socket?.remoteAddress);

        if (!ip || LOCALHOST_ADDRESSES.has(ip) || LOCALHOST_ADDRESSES.has(`::ffff:${ip}`)) {
            return res.json({ state: false });
        }

        const geo = geoip.lookup(ip);
        if (!geo || !Array.isArray(geo.ll) || geo.ll.length < 2) {
            return res.json({ state: false });
        }

        res.json({
            state: true,
            latitude: geo.ll[0],
            longitude: geo.ll[1],
        });
    } catch (error) {
        console.error('Error in GeoIP:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
