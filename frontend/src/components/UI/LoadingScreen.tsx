import './LoadingScreen.css';

export const APP_LOADING_ELEMENT_ID = 'app-loading';

const BRAND_NAME = 'ToolenMap';
const STATUS_LABEL = 'Loading';

const LoadingScreen = () => (
    <div
        className="app-loading"
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label={STATUS_LABEL}
    >
        <div className="app-loading__brand">{BRAND_NAME}</div>
        <div className="app-loading__spinner" aria-hidden="true" />
    </div>
);

export default LoadingScreen;
