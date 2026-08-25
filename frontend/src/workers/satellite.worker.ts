// @ts-ignore
import * as satellite from 'satellite.js';
import { getTLE } from '../utils/tle';
import { geodeticToEarthPickLocal } from '../utils/orbit';

function writeInvalidPosition(positions: Float32Array, i: number): void {
    positions[i * 3] = NaN;
    positions[i * 3 + 1] = NaN;
    positions[i * 3 + 2] = NaN;
}

// Store parsed satellite records
let satrecs: any[] = [];
let satelliteIds: any[] = []; // To keep track of IDs matching indices

self.onmessage = (e: MessageEvent) => {
    const { type, payload } = e.data;

    if (type === 'INIT') {
        const satellites = payload;
        satrecs = [];
        satelliteIds = [];

        satellites.forEach((sat: any) => {
            const { line1, line2 } = getTLE(sat);
            try {
                const satrec = satellite.twoline2satrec(line1, line2);
                satrecs.push(satrec);
                satelliteIds.push({ id: sat.id, noradId: sat.noradId });
            } catch (err) {
                satrecs.push(null);
                satelliteIds.push({ id: sat.id, noradId: sat.noradId });
            }
        });

        // Send back ready signal
        self.postMessage({ type: 'INIT_DONE', count: satrecs.length });
    }

    if (type === 'UPDATE') {
        const { date } = payload;
        const now = new Date(date);

        // Use Float32Array for positions [x, y, z, x, y, z...]
        // 3 floats per satellite
        const positions = new Float32Array(satrecs.length * 3);

        const gmst = satellite.gstime(now);

        for (let i = 0; i < satrecs.length; i++) {
            const satrec = satrecs[i];
            if (!satrec) {
                writeInvalidPosition(positions, i);
                continue;
            }

            const positionAndVelocity = satellite.propagate(satrec, now);
            // Check if propagation failed or returned default
            if (!positionAndVelocity || !positionAndVelocity.position) {
                writeInvalidPosition(positions, i);
                continue;
            }

            const positionEci = positionAndVelocity.position;

            if (positionEci && typeof positionEci !== 'boolean') {
                // @ts-ignore
                const geodetic = satellite.eciToGeodetic(positionEci, gmst);
                // EarthPickGroup-local SphereGeometry (+X=0°, -Z=90°E). GMST is only group yaw.
                const { x, y, z } = geodeticToEarthPickLocal(geodetic);

                positions[i * 3] = x;
                positions[i * 3 + 1] = y;
                positions[i * 3 + 2] = z;
            } else {
                writeInvalidPosition(positions, i);
            }
        }

        // Transfer the buffer array back to main thread
        // @ts-ignore
        self.postMessage({ type: 'UPDATE_DONE', positions }, [positions.buffer]);
    }
};
