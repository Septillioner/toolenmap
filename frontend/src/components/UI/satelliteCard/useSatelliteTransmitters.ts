import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { getSatelliteTransmitters } from '../../../services/api';
import type { Transmitter } from '../../../types/transmitter';

export type TransmitterLoadStatus = 'loading' | 'ready' | 'error';

/**
 * The Overview spectrum strip and the Radio tab read the same catalog, so the
 * result is cached per NORAD: switching tabs on one satellite, or re-selecting a
 * recent one, must not repeat the request. Bounded because a long session can
 * touch thousands of satellites.
 */
const MAX_CACHE_ENTRIES = 64;
const transmitterCache = new Map<number, Transmitter[]>();

const readCache = (noradId: number): Transmitter[] | undefined => transmitterCache.get(noradId);

const writeCache = (noradId: number, transmitters: Transmitter[]): void => {
    if (transmitterCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = transmitterCache.keys().next().value;
        if (oldestKey !== undefined) {
            transmitterCache.delete(oldestKey);
        }
    }
    transmitterCache.set(noradId, transmitters);
};

interface SatelliteTransmittersState {
    transmitters: Transmitter[];
    status: TransmitterLoadStatus;
    retry: () => void;
}

export const useSatelliteTransmitters = (noradId: number): SatelliteTransmittersState => {
    const [transmitters, setTransmitters] = useState<Transmitter[]>(
        () => readCache(noradId) ?? [],
    );
    const [status, setStatus] = useState<TransmitterLoadStatus>(
        () => (readCache(noradId) == null ? 'loading' : 'ready'),
    );
    const [reloadToken, setReloadToken] = useState(0);

    useEffect(() => {
        const cached = reloadToken === 0 ? readCache(noradId) : undefined;
        if (cached != null) {
            setTransmitters(cached);
            setStatus('ready');
            return;
        }

        const controller = new AbortController();
        setStatus('loading');

        getSatelliteTransmitters(noradId, controller.signal)
            .then((response) => {
                writeCache(noradId, response.data.transmitters);
                setTransmitters(response.data.transmitters);
                setStatus('ready');
            })
            .catch((error: unknown) => {
                if (axios.isCancel(error)) {
                    return;
                }
                setTransmitters([]);
                setStatus('error');
            });

        return () => controller.abort();
    }, [noradId, reloadToken]);

    const retry = useCallback(() => {
        transmitterCache.delete(noradId);
        setReloadToken((token) => token + 1);
    }, [noradId]);

    return { transmitters, status, retry };
};
