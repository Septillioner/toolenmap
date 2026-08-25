import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { DROPUP } from './toolbarStyles';

export type ViewportShift = {
    x: number;
    y: number;
};

export const ZERO_VIEWPORT_SHIFT: ViewportShift = { x: 0, y: 0 };

const readViewportBox = (): { left: number; top: number; right: number; bottom: number } => {
    const visual = window.visualViewport;
    if (visual) {
        return {
            left: visual.offsetLeft,
            top: visual.offsetTop,
            right: visual.offsetLeft + visual.width,
            bottom: visual.offsetTop + visual.height,
        };
    }
    return {
        left: 0,
        top: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
    };
};

export const viewportShiftForRect = (rect: DOMRect): ViewportShift => {
    const padding = DROPUP.VIEWPORT_CLAMP_PADDING_PX;
    const viewport = readViewportBox();
    let x = 0;
    let y = 0;
    if (rect.right > viewport.right - padding) {
        x = viewport.right - padding - rect.right;
    }
    if (rect.left + x < viewport.left + padding) {
        x = viewport.left + padding - rect.left;
    }
    if (rect.top + y < viewport.top + padding) {
        y = viewport.top + padding - rect.top;
    }
    if (rect.bottom + y > viewport.bottom - padding) {
        y = viewport.bottom - padding - rect.bottom;
    }
    return { x, y };
};

const shiftsEqual = (a: ViewportShift, b: ViewportShift): boolean =>
    a.x === b.x && a.y === b.y;

export const useViewportClamp = (): {
    clampRef: RefObject<HTMLDivElement | null>;
    clampStyle: CSSProperties;
} => {
    const clampRef = useRef<HTMLDivElement>(null);
    const [shift, setShift] = useState<ViewportShift>(ZERO_VIEWPORT_SHIFT);

    useLayoutEffect(() => {
        const node = clampRef.current;
        if (!node) {
            return;
        }

        const measure = () => {
            const previous = node.style.transform;
            node.style.transform = 'none';
            const next = viewportShiftForRect(node.getBoundingClientRect());
            node.style.transform = previous;
            setShift((current) => (shiftsEqual(current, next) ? current : next));
        };

        measure();
        window.addEventListener('resize', measure);
        window.visualViewport?.addEventListener('resize', measure);
        window.visualViewport?.addEventListener('scroll', measure);
        return () => {
            window.removeEventListener('resize', measure);
            window.visualViewport?.removeEventListener('resize', measure);
            window.visualViewport?.removeEventListener('scroll', measure);
        };
    }, []);

    return {
        clampRef,
        clampStyle: { transform: `translate(${shift.x}px, ${shift.y}px)` },
    };
};
