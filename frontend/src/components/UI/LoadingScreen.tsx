import './LoadingScreen.css';

export const APP_LOADING_ELEMENT_ID = 'app-loading';

export type LoadingPhase = 'scene' | 'catalog';

const BRAND_NAME = 'ToolenMap';
const STATUS_LABEL = 'Loading';
const PHASE_STATUS: Record<LoadingPhase, string> = {
    scene: 'Scene',
    catalog: 'Catalog',
};

interface LoadingScreenProps {
    phase?: LoadingPhase;
}

const LoadingScreen = ({ phase = 'scene' }: LoadingScreenProps) => (
    <div
        className="app-loading"
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label={`${STATUS_LABEL}: ${PHASE_STATUS[phase]}`}
    >
        <div className="app-loading__brand">{BRAND_NAME}</div>
        <div className="app-loading__spinner" aria-hidden="true" />
        <div className="app-loading__status">{PHASE_STATUS[phase]}</div>
    </div>
);

export default LoadingScreen;
