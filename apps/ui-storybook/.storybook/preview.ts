import { configureLogging, parseLevels } from '@repo/commons';
import type { Preview } from '@storybook/react-vite';
import { themes } from 'storybook/theming';

// The app's styles: @repo/ui's theme plus the classes of web's components.
import '@repo/web/styles.css';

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
    // Docs pages default to the light theme, where the dark theme's light text
    // is hard to read.
    docs: { theme: themes.dark },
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

  globalTypes: {
    theme: {
      description: 'Theme of the components',
      toolbar: {
        title: 'Theme',
        dynamicTitle: true,
        items: [
          { value: 'dark', title: 'Dark', icon: 'moon' },
          { value: 'light', title: 'Light', icon: 'sun' },
        ],
      },
    },
  },

  // Dark first, like the web app.
  initialGlobals: { theme: 'dark' },

  decorators: [
    (story, { globals }) => {
      // The class that turns on the dark colors in @repo/ui/theme.css.
      document.documentElement.classList.toggle(
        'dark',
        globals.theme === 'dark',
      );
      return story();
    },
  ],

  // INFO: uncomment to enable auto-generated documentation for all stories
  // tags: ["autodocs"],
};

export default preview;
