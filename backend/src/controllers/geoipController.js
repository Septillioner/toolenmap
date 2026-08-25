const geoip = require('geoip-lite');

const LOCALHOST_ADDRESSES = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);

const firstForwardedIp = (value) => {
    if (typeof value !== 'string' || value.trim() === '') {
        return null;
    }
    return value.split(',')[0].trim();
};

exports.getGeoIP = (req, res) => {
    try {
        const queryIp = Array.isArray(req.query.ip) ? req.query.ip[0] : req.query.ip;
        const ip = queryIp
            || firstForwardedIp(req.headers['x-forwarded-for'])
            || req.socket?.remoteAddress;

        if (!ip || LOCALHOST_ADDRESSES.has(ip)) {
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
