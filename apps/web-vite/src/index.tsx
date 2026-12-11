import React from 'react';
import ReactDOM from 'react-dom/client';
import { WebApp } from '@repo/web';
import { rootOptions } from '@repo/web/optional-features';
import './index.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('no root element');
}

// index.html carries the title, so the build's APP_REACT_TITLE reaches the app.
const title = root.dataset.title ?? '';

ReactDOM.createRoot(root, rootOptions).render(
  <React.StrictMode>
    <WebApp title={title} href="#">
      <div>trt</div>
    </WebApp>
  </React.StrictMode>,
);
