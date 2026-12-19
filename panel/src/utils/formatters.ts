const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_PER_MONTH = 30;

const SINGLE_DECIMAL_PLACE = 1;

export function formatNumber(value: number | null | undefined): string {
    if (value == null || Number.isNaN(value)) {
        return '—';
    }
    return new Intl.NumberFormat('en-US').format(value);
}

export function formatAgeHours(ageHours: number | null): string {
    if (ageHours == null || Number.isNaN(ageHours)) {
        return 'Unknown';
    }
    if (ageHours < SINGLE_DECIMAL_PLACE) {
        const minutes = Math.max(0, Math.round(ageHours * MINUTES_PER_HOUR));
        return `${minutes}m ago`;
    }
    return `${ageHours.toFixed(SINGLE_DECIMAL_PLACE)}h ago`;
}

export function formatDuration(durationMs: number): string {
    if (durationMs < MS_PER_SECOND) {
        return `${Math.round(durationMs)} ms`;
    }
    return `${(durationMs / MS_PER_SECOND).toFixed(SINGLE_DECIMAL_PLACE)} s`;
}

export function formatIsoTimestamp(isoString: string | null): string {
    if (isoString == null || isoString.trim() === '') {
        return '—';
    }
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
        return isoString;
    }
    return parsed.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC').replace('Z', ' UTC');
}

export function formatRelativeTime(isoString: string | null): string {
    if (isoString == null || isoString.trim() === '') {
        return '—';
    }
    const parsed = new Date(isoString);
    const timeMs = parsed.getTime();
    if (Number.isNaN(timeMs)) {
        return isoString;
    }

    const elapsedSeconds = Math.floor((Date.now() - timeMs) / MS_PER_SECOND);
    if (elapsedSeconds < 0) {
        return 'Just now';
    }
    if (elapsedSeconds < SECONDS_PER_MINUTE) {
        return `${elapsedSeconds}s ago`;
    }

    const elapsedMinutes = Math.floor(elapsedSeconds / SECONDS_PER_MINUTE);
    if (elapsedMinutes < MINUTES_PER_HOUR) {
        return `${elapsedMinutes}m ago`;
    }

    const elapsedHours = Math.floor(elapsedMinutes / MINUTES_PER_HOUR);
    if (elapsedHours < HOURS_PER_DAY) {
        return `${elapsedHours}h ago`;
    }

    const elapsedDays = Math.floor(elapsedHours / HOURS_PER_DAY);
    if (elapsedDays < DAYS_PER_MONTH) {
        return `${elapsedDays}d ago`;
    }

    return parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}
