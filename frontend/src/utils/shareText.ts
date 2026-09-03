import { isNativePlatform } from './nativePlatform';

export type ShareTextResult = 'shared' | 'copied' | 'failed';

const copyWithClipboardApi = async (text: string): Promise<boolean> => {
    if (!navigator.clipboard?.writeText) {
        return false;
    }
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
};

/**
 * Prefer the OS share sheet on native; fall back to clipboard so Copy view
 * still works when Share is cancelled or unavailable.
 */
export const shareOrCopyText = async (args: {
    title: string;
    text: string;
    url?: string;
}): Promise<ShareTextResult> => {
    if (isNativePlatform()) {
        try {
            const { Share } = await import('@capacitor/share');
            await Share.share({
                title: args.title,
                text: args.text,
                url: args.url,
                dialogTitle: args.title,
            });
            return 'shared';
        } catch {
            // User cancel or plugin failure → clipboard fallback below.
        }
    }

    const copied = await copyWithClipboardApi(args.url ?? args.text);
    return copied ? 'copied' : 'failed';
};
