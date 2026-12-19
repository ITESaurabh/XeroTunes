import React, { useContext, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { createTheme, CssBaseline, responsiveFontSizes, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StateProvider, store } from './utils/store';
import { IpcProvider } from './state/ipc';
import { getActiveTheme, getThemeSettings } from './utils/LocStoreUtil';
import { AMETHYST, getBaseTheme } from '../config/theme';
import Titlebar from './components/Titlebar';
import TagManagerView from './views/TagManager';
import './styles/core.scss';
import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';

const root = createRoot(document.getElementById('app')!);
const queryClient = new QueryClient();

const App = () => {
  const { dispatch } = useContext(store);
  const { mode, rippleEffect, disableAnimations } = getThemeSettings();
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const themePref = mode === 1 ? 'light' : mode === 2 ? 'dark' : systemDark ? 'dark' : 'light';
  const theme = useMemo(() => {
    const active = getActiveTheme();
    const c = active[themePref] ?? AMETHYST[themePref];
    const base = getBaseTheme(themePref, active, { rippleEffect, disableAnimations });
    // Bands inside a pane take the pane's own tone, so page and pane are the only boxes.
    const palette = {
      ...base.palette,
      surfaces: { ...base.palette.surfaces, listHeader: c.backgroundDefault },
    };
    return responsiveFontSizes(
      createTheme({
        ...base,
        palette,
        components: {
          ...base.components,
          // Every subheader here heads a menu section. MUI paints it in the plain paper
          // colour, a dark band on a menu's lighter elevated paper; a rule divides instead.
          MuiListSubheader: {
            defaultProps: { disableSticky: true },
            styleOverrides: {
              root: ({ theme: t }) => ({
                backgroundColor: 'transparent',
                lineHeight: '36px',
                '&:not(:first-of-type)': {
                  borderTop: `1px solid ${t.palette.divider}`,
                  marginTop: 4,
                },
              }),
            },
          },
        },
      })
    );
  }, [themePref, rippleEffect, disableAnimations]);

  // The title bar dims when the window loses focus; App.tsx does this in the main window.
  useEffect(() => {
    const setFocused = (payload: boolean) => dispatch({ type: 'SET_WINDOW_FOCUSED', payload });
    const onFocus = () => setFocused(true);
    const onBlur = () => setFocused(false);
    setFocused(document.hasFocus());
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, [dispatch]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Titlebar minimal transparent title="Tag Manager" />
      <TagManagerView />
    </ThemeProvider>
  );
};

// Titlebar reads the router; this window has a single screen. IpcProvider's mini
// mode skips the main window's scan and playback listeners, and it feeds the
// maximise icon and the library search dialog's IPC.
root.render(
  <React.StrictMode>
    <StateProvider>
      <IpcProvider mini>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <App />
          </MemoryRouter>
        </QueryClientProvider>
      </IpcProvider>
    </StateProvider>
  </React.StrictMode>
);
