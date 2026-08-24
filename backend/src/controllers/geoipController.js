const geoip = require('geoip-lite');

exports.getGeoIP = (req, res) => {
    try {
        let ip = req.query.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress;

        // If testing on localhost, you might get ::1, which geoip-lite might not handle well or return null.
        // Ensure we have a valid IP.
        if (!ip || ip === '::1') {
            // Default or error? Maybe try to get public IP?
            // For now, if no IP provided, use a google DNS IP as fallback/test or return error.
            // But legacy code took IP as a parameter.
        }

        const geo = geoip.lookup(ip);

        if (geo) {
            res.json({
                state: true,
                country: [geo.country, '', ''], // legacy array format: code, code3, name. geoip-lite gives country code.
                region: [geo.region, ''], // legacy format
                city: geo.city,
                postal_code: '', // geoip-lite might not have postal
                latitude: geo.ll[0],
                longitude: geo.ll[1],
                metro_code: '',
                area_code: '',
                continent_code: ''
            });
        } else {
            res.json({ state: false });
        }
    } catch (error) {
        console.error('Error in GeoIP:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
