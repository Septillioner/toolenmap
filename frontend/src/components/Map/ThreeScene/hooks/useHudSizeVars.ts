import { useLayoutEffect } from 'react';

interface HudSizeVars {
    inlineSizeVar?: string;
    blockSizeVar?: string;
}

/**
 * Publishes a HUD element's measured size on the HUD root as CSS custom
 * properties, so siblings can lay out against it.
 *
 * The root ref belongs to an ancestor, and React attaches a parent ref only
 * after its children's layout effects have run: the root must therefore be
 * resolved at publish time, not at effect setup. Resolving it at setup left
 * every property unset for the whole mount and each consumer silently fell
 * back to a guessed size.
 */
export const useHudSizeVars = (
    elementRef: React.RefObject<HTMLElement | null>,
    hudRootRef: React.RefObject<HTMLElement | null>,
    { inlineSizeVar, blockSizeVar }: HudSizeVars,
): void => {
    useLayoutEffect(() => {
        const element = elementRef.current;
        if (!element) {
            return;
        }
        let publishedRoot: HTMLElement | null = null;
        const syncSize = () => {
            const root = hudRootRef.current;
            if (!root) {
                return;
            }
            publishedRoot = root;
            if (inlineSizeVar) {
                root.style.setProperty(inlineSizeVar, `${element.offsetWidth}px`);
            }
            if (blockSizeVar) {
                root.style.setProperty(blockSizeVar, `${element.offsetHeight}px`);
            }
        };
        syncSize();
        const observer = new ResizeObserver(syncSize);
        observer.observe(element);
        return () => {
            observer.disconnect();
            if (!publishedRoot) {
                return;
            }
            if (inlineSizeVar) {
                publishedRoot.style.removeProperty(inlineSizeVar);
            }
            if (blockSizeVar) {
                publishedRoot.style.removeProperty(blockSizeVar);
            }
        };
    }, [blockSizeVar, elementRef, hudRootRef, inlineSizeVar]);
};
