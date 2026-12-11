import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WebApp } from '@repo/web';
import { rootOptions } from '@repo/web/optional-features';
import './index.css';

const rootNode = document.getElementById('root');

if (!rootNode) {
  throw new Error('no root element');
}

// index.html carries the title, so the build's APP_REACT_TITLE reaches the app.
const title = rootNode.dataset.title ?? '';

createRoot(rootNode, rootOptions).render(
  <StrictMode>
    <WebApp href="#" title={title}>
      Content!
    </WebApp>
  </StrictMode>,
);
