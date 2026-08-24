/**
 * TLE (Two-Line Element) Parser
 * TLE formatını parse edip parametrelere ayırır
 */

export function parseTLE(tleName, line1, line2) {
    if (!line1 || !line2) {
        throw new Error('TLE lines cannot be empty');
    }

    // Line 1 parsing
    const catalogNumber = parseInt(line1.substring(2, 7).trim());
    const classification = line1.charAt(7);
    const intlDesignator = line1.substring(9, 17).trim();
    const epochYear = parseInt(line1.substring(18, 20));
    const epochDay = parseFloat(line1.substring(20, 32));
    const meanMotionDot = parseFloat(line1.substring(33, 43));
    const meanMotionDdot = parseFloat(line1.substring(44, 52));
    const bstar = parseFloat(line1.substring(53, 61));
    const ephemerisType = parseInt(line1.charAt(62));
    const elementNumber = parseInt(line1.substring(64, 68).trim());

    // Line 2 parsing
    const inclination = parseFloat(line2.substring(8, 16));
    const rightAscension = parseFloat(line2.substring(17, 25));
    const eccentricity = parseFloat('0.' + line2.substring(26, 33));
    const argOfPerigee = parseFloat(line2.substring(34, 42));
    const meanAnomaly = parseFloat(line2.substring(43, 51));
    const meanMotion = parseFloat(line2.substring(52, 63));
    const revNumber = parseInt(line2.substring(63, 68).trim());

    // Epoch hesaplama (yıl 2000'den sonra ise 2000 ekle, değilse 1900 ekle)
    const fullYear = epochYear < 57 ? 2000 + epochYear : 1900 + epochYear;

    // Epoch tarihini hesapla
    const epochDate = new Date(fullYear, 0, 1);
    epochDate.setDate(epochDay);

    return {
        name: tleName.trim(),
        catalogNumber,
        classification,
        intlDesignator,
        epochYear: fullYear,
        epochDay,
        epochDate: epochDate.toISOString(),
        meanMotionDot,
        meanMotionDdot,
        bstar,
        ephemerisType,
        elementNumber,
        inclination,
        rightAscension,
        eccentricity,
        argOfPerigee,
        meanAnomaly,
        meanMotion,
        revNumber,
        line1,
        line2
    };
}

/**
 * TLE text'ini parse edip obje dizisi döndürür
 */
export function parseTLEText(tleText) {
    const lines = tleText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    const satellites = [];

    for (let i = 0; i < lines.length; i += 3) {
        if (i + 2 >= lines.length) break;

        const name = lines[i];
        const line1 = lines[i + 1];
        const line2 = lines[i + 2];

        // TLE formatını kontrol et
        if (line1.startsWith('1 ') && line2.startsWith('2 ')) {
            try {
                const satellite = parseTLE(name, line1, line2);
                satellites.push(satellite);
            } catch (error) {
                console.error(`Error parsing TLE for ${name}:`, error.message);
            }
        }
    }

    return satellites;
}
