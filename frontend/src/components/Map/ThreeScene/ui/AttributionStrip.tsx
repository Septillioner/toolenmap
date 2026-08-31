import type { CSSProperties } from 'react';
import {
    HUD_COLORS,
    HUD_CREDIT,
    HUD_FONT,
    HUD_STACK,
    TOOLBAR,
    hudOffsetLeftCss,
    hudOffsetTopCss,
    hudPanelMaxWidthCss,
    hudStripStyle,
} from './toolbarStyles';

const POWERED_BY_PREFIX = 'Powered by';
const LYSEP_NAME = 'LYSEP';
const LYSEP_URL = 'https://www.lysep.com';
const AUTHORED_BY_PREFIX = 'Authored by';
const AUTHOR_NAME = 'septillioner';
const AUTHOR_GITHUB_URL = 'https://github.com/septillioner';
const DATA_FROM_PREFIX = 'Data';
const CELESTRAK_NAME = 'Celestrak';
const CELESTRAK_URL = 'https://celestrak.org/';
const SATNOGS_NAME = 'SatNOGS';
const SATNOGS_URL = 'https://db.satnogs.org/';
const HYG_NAME = 'HYG';
const HYG_URL = 'https://codeberg.org/astronexus/hyg';
const LEGAL_LABEL = 'Legal';
const ATTRIBUTION_HREF = '/legal/attribution.html';
const PRIVACY_HREF = '/legal/privacy.html';
const CREDIT_ARIA_LABEL =
    'Powered by LYSEP. Authored by septillioner. Orbital data from Celestrak, transmitter data from SatNOGS, star data from the HYG database. Legal.';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const EXTERNAL_LINK_REL = 'noopener noreferrer';
const EXTERNAL_LINK_TARGET = '_blank';
const ROW_SEPARATOR = ' · ';

interface CreditLinkProps {
    href: string;
    label: string;
    external?: boolean;
}

interface AttributionStripProps {
    isCompact?: boolean;
}

const creditLinkStyle = (): CSSProperties => ({
    color: HUD_COLORS.ACCENT,
    textDecoration: 'none',
    pointerEvents: 'auto',
    fontWeight: HUD_CREDIT.FONT_WEIGHT,
});

const CreditLink = ({ href, label, external = false }: CreditLinkProps) => (
    <a
        className={HUD_FOCUSABLE_CLASS}
        href={href}
        {...(external
            ? { target: EXTERNAL_LINK_TARGET, rel: EXTERNAL_LINK_REL }
            : {})}
        style={creditLinkStyle()}
    >
        {label}
    </a>
);

const AttributionStrip = ({ isCompact = false }: AttributionStripProps) => (
    <div
        aria-label={CREDIT_ARIA_LABEL}
        style={{
            ...hudStripStyle(true, isCompact),
            position: 'absolute',
            top: hudOffsetTopCss(HUD_CREDIT.TOP_PX + HUD_CREDIT.WATERMARK_OFFSET_PX),
            left: hudOffsetLeftCss(HUD_CREDIT.LEFT_PX),
            zIndex: HUD_STACK.WATERMARK_Z_INDEX,
            pointerEvents: 'none',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: `${HUD_CREDIT.ROW_GAP_PX}px`,
            padding: `${HUD_CREDIT.PADDING_Y_PX}px ${HUD_CREDIT.PADDING_X_PX}px`,
            color: HUD_COLORS.TEXT_MUTED,
            fontFamily: HUD_FONT.FAMILY,
            fontSize: `${HUD_CREDIT.FONT_SIZE_PX}px`,
            lineHeight: HUD_CREDIT.LINE_HEIGHT,
            userSelect: 'none',
            whiteSpace: isCompact ? 'normal' : 'nowrap',
            maxWidth: isCompact
                ? hudPanelMaxWidthCss(TOOLBAR.CLOCK_CLEARANCE_FALLBACK_PX)
                : undefined,
            textAlign: 'left',
        }}
    >
        <span>
            {POWERED_BY_PREFIX}
            {' '}
            <CreditLink href={LYSEP_URL} label={LYSEP_NAME} external />
            {ROW_SEPARATOR}
            {AUTHORED_BY_PREFIX}
            {' '}
            <CreditLink href={AUTHOR_GITHUB_URL} label={AUTHOR_NAME} external />
        </span>
        <span>
            {DATA_FROM_PREFIX}
            {' '}
            <CreditLink href={CELESTRAK_URL} label={CELESTRAK_NAME} external />
            {ROW_SEPARATOR}
            <CreditLink href={SATNOGS_URL} label={SATNOGS_NAME} external />
            {ROW_SEPARATOR}
            <CreditLink href={HYG_URL} label={HYG_NAME} external />
            {ROW_SEPARATOR}
            <CreditLink href={ATTRIBUTION_HREF} label={LEGAL_LABEL} />
            {ROW_SEPARATOR}
            <CreditLink href={PRIVACY_HREF} label="Privacy" />
        </span>
    </div>
);

export default AttributionStrip;
