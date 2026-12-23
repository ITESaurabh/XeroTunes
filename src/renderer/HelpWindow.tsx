import React, { useContext, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { createTheme, CssBaseline, responsiveFontSizes, ThemeProvider } from '@mui/material';
import { StateProvider, store } from './utils/store';
import { IpcProvider } from './state/ipc';
import { getActiveTheme, getThemeSettings } from './utils/LocStoreUtil';
import { getBaseTheme } from '../config/theme';
import Titlebar from './components/Titlebar';
import Help from './views/Help';
import './styles/core.scss';
import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import './styles/acrylicNoise';

const root = createRoot(document.getElementById('app')!);

const App = () => {
  const { dispatch } = useContext(store);
  const { mode, rippleEffect, disableAnimations } = getThemeSettings();
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const themePref = mode === 1 ? 'light' : mode === 2 ? 'dark' : systemDark ? 'dark' : 'light';
  const theme = useMemo(
    () =>
      responsiveFontSizes(
        createTheme(getBaseTheme(themePref, getActiveTheme(), { rippleEffect, disableAnimations }))
      ),
    [themePref, rippleEffect, disableAnimations]
  );

  // The title bar dims when the window loses focus, as in the main window.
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
      <Titlebar minimal transparent title="Help" />
      <Help />
    </ThemeProvider>
  );
};

// Titlebar reads the router and the store; IpcProvider's mini mode feeds its maximise icon.
root.render(
  <React.StrictMode>
    <StateProvider>
      <IpcProvider mini>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </IpcProvider>
    </StateProvider>
  </React.StrictMode>
);
