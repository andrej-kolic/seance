import { configureLogging, parseLevels } from '@repo/commons';
import type { Preview } from '@storybook/react-vite';
import { themes } from 'storybook/theming';

import '@repo/ui/theme.css';

// The same localStorage entry as the web app, so one way of setting levels
// works in both: localStorage.logLevels = 'ui:dynamic-list=info', then reload.
function storedLevels(): string {
  try {
    return localStorage.getItem('logLevels') ?? '';
  } catch {
    // A sandboxed iframe or blocked storage throws; Storybook must still start.
    return '';
  }
}

// Storybook is a dev tool, so every logger logs debug, built Storybook too.
configureLogging({ level: 'debug', levels: parseLevels(storedLevels()) });

const preview: Preview = {
  parameters: {
    // Docs pages default to the light theme; `normal` is the light or dark
    // theme, whichever the system prefers.
    docs: { theme: themes.normal },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      options: {
        // 👇 Default options
        dark: { name: 'Dark', value: '#333' },
        light: { name: 'Light', value: '#F7F9F2' },
        // 👇 Add your own
        maroon: { name: 'Maroon', value: '#400' },
        cfblue: { name: 'CF Blue', value: 'cornflowerblue' },
      },
    },
  },

  initialGlobals: {
    // 👇 Set the initial background color
    backgrounds: { value: 'cfblue' },
  },

  // INFO: uncomment to enable auto-generated documentation for all stories
  // tags: ["autodocs"],
};

export default preview;
