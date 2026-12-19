/**
 * SatNOGS transmitter row as served by GET /api/satellite/transmitters.
 * Frequencies are Hz; the UI formats them to MHz / GHz.
 */
export interface Transmitter {
    uuid: string;
    catalog_number: number | null;
    norad_follow_id: number | null;
    satnogs_sat_id: string;
    description: string | null;
    type: string | null;
    status: string | null;
    alive: boolean | null;
    uplink_low: number | null;
    uplink_high: number | null;
    uplink_drift: number | null;
    uplink_drifted: number | null;
    downlink_low: number | null;
    downlink_high: number | null;
    downlink_drift: number | null;
    downlink_drifted: number | null;
    mode: string | null;
    mode_id: number | null;
    uplink_mode: string | null;
    invert: boolean | null;
    baud: number | null;
    service: string | null;
    citation: string | null;
    iaru_coordination: string | null;
    iaru_coordination_url: string | null;
    frequency_violation: boolean | null;
    unconfirmed: boolean | null;
    source_updated_at: string | null;
}

export const TRANSMITTER_STATUS_ACTIVE = 'active';
