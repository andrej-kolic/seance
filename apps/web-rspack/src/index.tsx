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

// demo: a component export, so foo below triggers react/only-export-components
export const Wrapper = () => (
  <WebApp href="#" title={title}>
    Content!
  </WebApp>
);

createRoot(rootNode, rootOptions).render(
  <StrictMode>
    <Wrapper />
  </StrictMode>,
);

// demo: triggers the react/only-export-components lint warning
export const foo = () => {
  //
};
