import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    parseShareableView,
    shareableViewPath,
    type ShareableViewState,
} from '../utils/viewUrl';

export const useShareableView = () => {
    const boot = useMemo(() => parseShareableView(window.location.search), []);
    const [inbound, setInbound] = useState(boot);
    const [inboundGeneration, setInboundGeneration] = useState(0);
    const applyingInboundRef = useRef(false);
    const didCanonicalizeRef = useRef(false);

    useEffect(() => {
        const onPopState = () => {
            applyingInboundRef.current = true;
            setInbound(parseShareableView(window.location.search));
            setInboundGeneration((generation) => generation + 1);
        };
        window.addEventListener('popstate', onPopState);
        return () => {
            window.removeEventListener('popstate', onPopState);
        };
    }, []);

    const syncView = useCallback((state: ShareableViewState) => {
        const nextUrl = shareableViewPath(state);
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

        if (applyingInboundRef.current) {
            if (nextUrl !== currentUrl) {
                window.history.replaceState(null, '', nextUrl);
            }
            applyingInboundRef.current = false;
            return;
        }

        if (!didCanonicalizeRef.current) {
            didCanonicalizeRef.current = true;
            if (nextUrl !== currentUrl) {
                window.history.replaceState(null, '', nextUrl);
            }
            return;
        }

        if (nextUrl === currentUrl) {
            return;
        }
        window.history.pushState(null, '', nextUrl);
    }, []);

    return {
        boot,
        inbound,
        inboundGeneration,
        syncView,
    };
};
