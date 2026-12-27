import { createRoot } from 'react-dom/client';

import { ChartPreview } from './ChartPreview.js';
import { DialogPreview } from './DialogPreview.js';
import { Gallery } from './Gallery.js';
import { LayoutPreview } from './LayoutPreview.js';
import { PageErrorPreview } from './PageErrorPreview.js';
import { PagesPreview } from './PagesPreview.js';
import { PartsPreview } from './PartsPreview.js';
import { ShellPreview } from './ShellPreview.js';
import { SignOutPreview } from './SignOutPreview.js';
import { TwoFactorPreview } from './TwoFactorPreview.js';

import './preview.css';

function pageOf(params: URLSearchParams): React.JSX.Element {
    if (params.has('shell')) return <ShellPreview />;
    if (params.has('two-factor')) return <TwoFactorPreview />;
    if (params.has('sign-out')) return <SignOutPreview />;
    if (params.has('page-error')) return <PageErrorPreview />;
    if (params.has('dialog')) return <DialogPreview />;
    if (params.has('chart')) return <ChartPreview />;
    if (params.has('pages')) return <PagesPreview />;
    if (params.has('parts')) return <PartsPreview />;
    if (params.has('layout')) return <LayoutPreview />;

    return <Gallery />;
}

createRoot(document.querySelector('#root')!).render(pageOf(new URLSearchParams(window.location.search)));
