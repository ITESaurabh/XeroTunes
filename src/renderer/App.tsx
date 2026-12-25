import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { store } from './utils/store';
import { getThemeSettings, getOnboardingComplete, getStartInVinylMode } from './utils/LocStoreUtil';
import { moodScan } from './utils/moodScan';
import { useSmartShuffle } from './utils/smartShuffle';
import Onboarding from './views/Onboarding';
import { useNavigate, useRoutes } from 'react-router';
import { createTheme, CssBaseline, responsiveFontSizes, ThemeProvider } from '@mui/material';
import routes from './utils/routes';
import { getBaseTheme } from '../config/theme';
import { ipcRenderer, webUtils } from 'electron';
import Titlebar from './components/Titlebar';
import ErrorBoundary from './components/ErrorBoundary';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QUERY_KEYS } from './constants/queryKeys';
import { useKeyboardShortcuts, SHORTCUTS } from './utils/useKeyboardShortcuts';
import { useMenuCommands } from './utils/useMenuCommands';
import { confirmNavigation } from './utils/navGuard';
import { APP_DISPLAY_NAME } from '../config/constants';
import { CHANNEL } from '../config/channel';
import ChangelogDialog from './components/ChangelogDialog';
import './styles/acrylicNoise';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data stays fresh for 1 min → no refetch on quick re-mount
      staleTime: 60 * 1000,
      // Unused query cache is released after 30 s; that keeps RAM tight while
      // still feeling instant for fast back-and-forth navigation.
      gcTime: 30 * 1000,
    },
  },
});

const App = () => {
  const { state, dispatch } = useContext(store);
  useSmartShuffle(state, dispatch);
  const [systemIsDark, setSystemIsDark] = useState(true);
  const [onboardingComplete, setOnboardingComplete] = useState(() => getOnboardingComplete());
  const [crashed, setCrashed] = useState(false);
  const themeSettings = getThemeSettings();

  const themePref = useMemo(() => {
    if (themeSettings.mode === 1) return 'light';
    if (themeSettings.mode === 2) return 'dark';
    return systemIsDark ? 'dark' : 'light';
  }, [themeSettings.mode, systemIsDark]);
  const finalRoutes = useMemo(() => routes, []);

  const element = useRoutes(finalRoutes);

  // The library is pushed first so the deck's back button still leads somewhere.
  const navigate = useNavigate();
  useEffect(() => {
    if (!onboardingComplete || !getStartInVinylMode()) return;
    navigate('/main_window', { replace: true });
    navigate('/main_window/vinyl');
    // A launch preference: once at startup, not again when onboarding finishes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const theme = useMemo(() => {
    const darkModeTheme = createTheme(
      getBaseTheme(themePref, state.appTheme, {
        rippleEffect: state.rippleEffect,
        disableAnimations: state.disableAnimations,
      })
    );
    return responsiveFontSizes(darkModeTheme);
  }, [themePref, state.appTheme, state.rippleEffect, state.disableAnimations]);

  useEffect(() => {
    ipcRenderer
      .invoke('get-dark-mode')
      .then(darkMode => {
        setSystemIsDark(darkMode);
      })
      .catch(() => undefined);
    // Follow OS light/dark changes at runtime for the Auto theme.
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const setFocused = (focused: boolean) =>
      dispatch({ type: 'SET_WINDOW_FOCUSED', payload: focused });
    const handleFocus = () => setFocused(true);
    const handleBlur = () => setFocused(false);
    // Sync in case focus changed before this effect ran.
    setFocused(document.hasFocus());
    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
    };
  }, [dispatch]);

  // File drags only, so dragging selected text into a field still works.
  useEffect(() => {
    const carriesFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const onDragOver = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
    };
    const onDrop = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      const paths = [...e.dataTransfer!.files].map(f => webUtils.getPathForFile(f)).filter(Boolean);
      if (paths.length) ipcRenderer.invoke('open-paths', paths).catch(() => undefined);
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  // Only the list keys: invalidating the whole cache would make every active view
  // refetch in parallel and flash empty states.
  useEffect(() => {
    const handler = () => {
      const listKeys = [
        QUERY_KEYS.ALL_SONGS,
        QUERY_KEYS.ALL_ALBUMS,
        QUERY_KEYS.ALL_ARTISTS,
        QUERY_KEYS.RECENTLY_ADDED,
        QUERY_KEYS.HISTORY,
        QUERY_KEYS.FAVOURITE_SONGS,
        QUERY_KEYS.PLAYLISTS,
        QUERY_KEYS.PLAYLIST_TRACKS,
        QUERY_KEYS.FOLDERS_WITH_SONGS,
        QUERY_KEYS.FOLDER_CHILDREN,
        QUERY_KEYS.FOLDER_SONGS,
        QUERY_KEYS.ALL_GENRES,
        QUERY_KEYS.ALL_YEARS,
      ];
      listKeys.forEach(key => {
        queryClient.invalidateQueries({ queryKey: [key], refetchType: 'active' });
      });
    };
    ipcRenderer.on('library-updated', handler);
    return () => {
      ipcRenderer.removeListener('library-updated', handler);
    };
  }, []);

  // New tracks join the mood scan; it does nothing while the setting is off.
  useEffect(() => {
    const sync = () => void moodScan.sync();
    sync();
    ipcRenderer.on('library-updated', sync);
    return () => {
      ipcRenderer.removeListener('library-updated', sync);
    };
  }, []);

  // The main-process sweep emits one artist at a time for hours, so patch the
  // cached list instead of invalidating; a refetch each time rescans the library.
  useEffect(() => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      { artistId, uri }: { artistId: number; uri: string | null }
    ) => {
      if (!uri) return;
      queryClient.setQueriesData<Array<{ Id?: number }>>(
        { queryKey: [QUERY_KEYS.ALL_ARTISTS] },
        old =>
          Array.isArray(old)
            ? old.map(a => (a?.Id === artistId ? { ...a, ProfileImgUri: uri, ProfileImg: uri } : a))
            : old
      );
    };
    ipcRenderer.on('artist-image-updated', handler);
    return () => {
      ipcRenderer.removeListener('artist-image-updated', handler);
    };
  }, []);

  useEffect(() => {
    dispatch({ type: 'SET_THEME_MODE', payload: themeSettings.mode });
  }, [themeSettings.mode, dispatch]);

  useEffect(() => {
    const title = state.track?.Title;
    const artist = state.track?.ArtistName;
    document.title = title
      ? `${state.queueIndex + 1}. ${title}${artist ? ` - ${artist}` : ''} - ${APP_DISPLAY_NAME}`
      : APP_DISPLAY_NAME;
  }, [state.track, state.queueIndex]);

  const [changelogOpen, setChangelogOpen] = useState(false);
  const [updatedTo, setUpdatedTo] = useState<string | null>(null);
  const showChangelog = useCallback(() => {
    setUpdatedTo(null);
    setChangelogOpen(true);
  }, []);
  useMenuCommands({ onShowChangelog: showChangelog });

  useEffect(() => {
    ipcRenderer
      .invoke('take-update-notice')
      .then((version: string | null) => {
        if (!version) return;
        setUpdatedTo(version);
        setChangelogOpen(true);
      })
      .catch(() => undefined);
  }, []);

  // Mirrors the title bar's back button, which stops at the first screen.
  const goHistory = useCallback(
    async (delta: -1 | 1) => {
      if (delta < 0 && !((window.history.state?.idx ?? 0) > 0)) return;
      if (await confirmNavigation()) navigate(delta);
    },
    [navigate]
  );

  useEffect(() => {
    const onMouseUp = (e: MouseEvent) => {
      if (e.button !== 3 && e.button !== 4) return;
      e.preventDefault();
      void goHistory(e.button === 3 ? -1 : 1);
    };
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  }, [goHistory]);

  const toggleSearch = () =>
    dispatch({ type: 'SET_SEARCH_ENABLED', payload: !state.searchEnabled });
  useKeyboardShortcuts(
    [
      { ...SHORTCUTS.SEARCH, action: toggleSearch },
      { key: 'f', ctrl: true, action: toggleSearch },
      { key: 'ArrowLeft', alt: true, yieldToFocus: true, action: () => void goHistory(-1) },
      { key: 'ArrowRight', alt: true, yieldToFocus: true, action: () => void goHistory(1) },
    ],
    { dispatch }
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Titlebar minimal={!onboardingComplete || crashed} />
        <ErrorBoundary scope="app" onErrorChange={setCrashed}>
          {onboardingComplete ? (
            element
          ) : (
            <Onboarding onFinish={() => setOnboardingComplete(true)} />
          )}
        </ErrorBoundary>
        <ChangelogDialog
          open={changelogOpen}
          onClose={() => setChangelogOpen(false)}
          stableOnly={CHANNEL === 'stable'}
          updatedTo={updatedTo}
        />
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
