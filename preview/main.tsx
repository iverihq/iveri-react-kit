import { createRoot } from 'react-dom/client';

import { Gallery } from './Gallery.js';
import { ShellPreview } from './ShellPreview.js';
import { TwoFactorPreview } from './TwoFactorPreview.js';

import './preview.css';

function pageOf(params: URLSearchParams): React.JSX.Element {
    if (params.has('shell')) return <ShellPreview />;
    if (params.has('two-factor')) return <TwoFactorPreview />;

    return <Gallery />;
}

createRoot(document.querySelector('#root')!).render(pageOf(new URLSearchParams(window.location.search)));
