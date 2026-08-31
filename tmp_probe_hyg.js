// Cross-check: our scene -> ECF -> look-angle chain vs Astronomy Engine's own
// topocentric Horizon(), for stars, the Sun and the Moon.
const Astronomy = require('./frontend/node_modules/astronomy-engine');
const satellite = require('./frontend/node_modules/satellite.js');

const EARTH_RADIUS_SCENE = 1;
const WGS84_KM = 6378.137;
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const ARCSEC = 3600;

const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_JY = 365.25 * 24 * 3600 * 1000;

function j2000Dir(raRad, decRad, pmRa, pmDec, years) {
    const cd = Math.cos(decRad); const sd = Math.sin(decRad);
    const cr = Math.cos(raRad); const sr = Math.sin(raRad);
    const e = pmRa * years; const n = pmDec * years;
    const x = cd * cr + e * -sr + n * -sd * cr;
    const y = cd * sr + e * cr + n * -sd * sr;
    const z = sd + n * cd;
    const L = Math.hypot(x, y, z);
    return { x: x / L, y: y / L, z: z / L };
}

function sceneBasisFromJ2000(date) {
    const rot = Astronomy.Rotation_EQJ_EQD(date).rot;
    const m = new Array(9);
    for (let c = 0; c < 3; c++) {
        m[c] = rot[c][0];
        m[3 + c] = rot[c][2];
        m[6 + c] = -rot[c][1];
    }
    return m;
}

function applyBasis(m, v) {
    return {
        x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
        y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
        z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
    };
}

// scene world -> EarthPickGroup local (undo the GMST yaw) -> geodetic -> ECF -> look angles
function lookAngles(date, observer, worldDir, distanceScene) {
    const g = satellite.gstime(date);
    const wx = worldDir.x * distanceScene;
    const wy = worldDir.y * distanceScene;
    const wz = worldDir.z * distanceScene;
    const lx = wx * Math.cos(g) - wz * Math.sin(g);
    const ly = wy;
    const lz = wx * Math.sin(g) + wz * Math.cos(g);

    const r = Math.hypot(lx, ly, lz);
    const latitude = Math.atan2(ly, Math.hypot(lx, lz));
    const longitude = Math.atan2(-lz, lx);
    const height = (r - EARTH_RADIUS_SCENE) * (WGS84_KM / EARTH_RADIUS_SCENE);

    const ecf = satellite.geodeticToEcf({ latitude, longitude, height });
    const look = satellite.ecfToLookAngles(
        { latitude: observer.latitude * RAD, longitude: observer.longitude * RAD, height: observer.height },
        ecf,
    );
    return {
        az: ((look.azimuth * DEG) % 360 + 360) % 360,
        alt: look.elevation * DEG,
    };
}

function diffArcsec(a, b) {
    let d = a - b;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d * ARCSEC;
}

const observer = new Astronomy.Observer(41.0082, 28.9784, 100); // Istanbul, 100 m
const obsPlain = { latitude: 41.0082, longitude: 28.9784, height: 0.1 };

const stars = [
    { name: 'Sirius', ra: 1.7677953696021995, dec: -0.291751258517685, pmRa: -0.0000026471311772, pmDec: -0.000005929659164 },
    { name: 'Polaris', ra: 0.6622870748653336, dec: 1.5579526129751475, pmRa: 0.0000002143846095, pmDec: -0.000000056917126 },
    { name: 'Vega', ra: 4.873563095509031, dec: 0.6769031163973025, pmRa: 0.0000009745724607, pmDec: 0.000001393645406 },
    { name: "Barnard's Star", ra: 4.702826031672147, dec: 0.08191507873243374, pmRa: -0.0000038680374689, pmDec: 0.000050066369421 },
];

for (const dateIso of ['2026-08-31T21:00:00Z', '2026-02-14T03:30:00Z']) {
    const date = new Date(dateIso);
    const years = (date.getTime() - J2000_MS) / MS_PER_JY;
    const basis = sceneBasisFromJ2000(date);
    console.log('\n=== ' + dateIso + '  (J2000+' + years.toFixed(3) + 'y) ===');

    for (const s of stars) {
        const eqj = j2000Dir(s.ra, s.dec, s.pmRa, s.pmDec, years);
        const scene = applyBasis(basis, eqj);
        const mine = lookAngles(date, obsPlain, scene, 1e9);

        // Reference: rotate the same EQJ direction to EQD, then use Astronomy.Horizon.
        const eqd = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(date), new Astronomy.Vector(eqj.x, eqj.y, eqj.z, Astronomy.MakeTime(date)));
        const raHours = (Math.atan2(eqd.y, eqd.x) * DEG / 15 + 24) % 24;
        const decDeg = Math.asin(eqd.z / Math.hypot(eqd.x, eqd.y, eqd.z)) * DEG;
        const ref = Astronomy.Horizon(date, observer, raHours, decDeg, null);

        console.log(
            s.name.padEnd(16),
            'az', mine.az.toFixed(4), 'alt', mine.alt.toFixed(4),
            '| ref az', ref.azimuth.toFixed(4), 'alt', ref.altitude.toFixed(4),
            '| d(arcsec) az', diffArcsec(mine.az, ref.azimuth).toFixed(1), 'alt', diffArcsec(mine.alt, ref.altitude).toFixed(1),
        );
    }

    // Sun and Moon through the same chain, at TRUE geocentric distance.
    for (const body of ['Sun', 'Moon']) {
        const geo = Astronomy.GeoVector(body, date, true);
        const eqd = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(date), geo);
        const distAu = Math.hypot(eqd.x, eqd.y, eqd.z);
        const distScene = (distAu * 149597870.7) / WGS84_KM * EARTH_RADIUS_SCENE;
        const dir = { x: eqd.x / distAu, y: eqd.z / distAu, z: -eqd.y / distAu };
        const mine = lookAngles(date, obsPlain, dir, distScene);

        const eq = Astronomy.Equator(body, date, observer, true, true);
        const ref = Astronomy.Horizon(date, observer, eq.ra, eq.dec, null);
        console.log(
            body.padEnd(16),
            'az', mine.az.toFixed(4), 'alt', mine.alt.toFixed(4),
            '| ref az', ref.azimuth.toFixed(4), 'alt', ref.altitude.toFixed(4),
            '| d(arcsec) az', diffArcsec(mine.az, ref.azimuth).toFixed(1), 'alt', diffArcsec(mine.alt, ref.altitude).toFixed(1),
        );
    }
}
