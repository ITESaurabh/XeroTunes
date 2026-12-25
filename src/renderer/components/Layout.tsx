import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Titlebar from './Titlebar';
import { alpha, Theme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import { Alert, IconButton, Paper, Snackbar, Stack, useMediaQuery } from '@mui/material';
import Grid from '@mui/material/Unstable_Grid2/Grid2';
import { useLocation, useMatch, useNavigate, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded';

import PlayBar from './PlayBar';
import MainDrawer from './MainDrawer';
import AppDrawer from './AppDrawer';
import { store } from '../utils/store';
import { getLeftMenu, PLAYBACK_ERROR_EVENT } from '../utils/LocStoreUtil';
import SearchDialog from './SearchDialog';
import { DEFAULT_MENU_ORDER, MENU_ITEMS } from './menuItems';
import { arrangeMenu, isDivider, visibleMenu } from '../utils/leftMenu';
import { useKeyboardShortcuts, type KeyboardShortcut } from '../utils/useKeyboardShortcuts';

// In: the library fades under the deck. Out: it is already there beneath the
// deck lifting off, so nothing double-exposes. No initial={false} on its
// AnimatePresence: it reaches every page inside and blocks their entrances.
const fade = {
  initial: { opacity: 1 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.35 },
};

function Layout() {
  const isPhone = useMediaQuery(({ breakpoints }: Theme) => breakpoints.down('md'));
  const { state, dispatch } = useContext(store);
  // PlayBar stays mounted (hidden) under the deck: it owns the audio element,
  // and remounting it would stop playback.
  const vinyl = !!useMatch('/main_window/vinyl');
  // The element rather than <Outlet/>, so a page fading out keeps showing
  // itself instead of re-rendering as the route it is leaving for.
  const outlet = useOutlet();

  const navigate = useNavigate();
  const { pathname } = useLocation();
  // MainDrawer's condition for disabling its items.
  const libraryBusy = (state.isScanningLibrary && state.scanMode !== 'quick') || state.isSyncing;
  const shortcuts = useMemo<KeyboardShortcut[]>(() => {
    const togglePlayBar = () =>
      dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: !state.isPlayerBarVisible });
    const openMenuItem = (n: number) => {
      if (libraryBusy) return;
      const { order, hidden } = getLeftMenu();
      const id = visibleMenu(arrangeMenu(DEFAULT_MENU_ORDER, order), hidden).filter(
        i => !isDivider(i)
      )[n - 1];
      const item = id ? MENU_ITEMS.get(id) : undefined;
      if (!item) return;
      // Replacing on the current page, as <Link> does.
      if (item.href) navigate(item.href, { replace: item.href === pathname });
      else item.onOpen?.();
      if (isPhone) dispatch({ type: 'SET_MENU_EXPANDED', payload: false });
    };
    return [
      { key: 'b', yieldToFocus: true, action: togglePlayBar },
      { key: 'b', ctrl: true, action: togglePlayBar },
      ...Array.from({ length: 9 }, (_, i) => ({
        key: String(i + 1),
        ctrl: true,
        action: () => openMenuItem(i + 1),
      })),
    ];
  }, [dispatch, navigate, pathname, isPhone, libraryBusy, state.isPlayerBarVisible]);
  useKeyboardShortcuts(shortcuts);

  // PlayBar unmounts with the track it is reporting on, so the snackbar lives here.
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  useEffect(() => {
    const handler = (e: Event) => setPlaybackError((e as CustomEvent<string>).detail);
    window.addEventListener(PLAYBACK_ERROR_EVENT, handler);
    return () => window.removeEventListener(PLAYBACK_ERROR_EVENT, handler);
  }, []);

  // The queue pins rows above the bar, so it needs the real top edge. barFloat mirrors the
  // bottom/y offsets below; the height changes with the lyrics panel and the window size.
  const barRef = useRef<HTMLDivElement>(null);
  const barFloat = isPhone ? 0 : 20;
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const report = () =>
      dispatch({ type: 'SET_PLAYBAR_INSET', payload: barFloat + el.offsetHeight });
    report();
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => observer.disconnect();
  }, [barFloat, dispatch]);

  useEffect(() => {
    if (isPhone) {
      dispatch({ type: 'SET_MENU_EXPANDED', payload: false });
    } else {
      dispatch({ type: 'SET_MENU_EXPANDED', payload: true });
    }
  }, [isPhone, dispatch]);

  // Clipped so the deck's lift-off, scaled past the edges, never scrolls the window.
  // `clip`, not `hidden`: a hidden box still scrolls when something inside it is
  // focused or scrolled into view, which slid the whole app up under the title bar.
  return (
    <Box height={'100%'} position="relative" overflow="clip">
      <Titlebar />
      <Box display={'flex'} height={'100%'}>
        <AnimatePresence>
          {!vinyl && (
            <motion.div key="drawer" style={{ height: '100%', flex: 'none' }} {...fade}>
              <AppDrawer
                variant={isPhone ? 'temporary' : 'permanent'}
                sx={{
                  height: '100%',
                  '&::-webkit-scrollbar': { display: 'none' },
                  msOverflowStyle: 'none',
                }}
                PaperProps={{
                  style: {
                    paddingTop: '32px',
                    backgroundColor: 'transparent',
                    borderRight: 'none',
                  },
                }}
                ModalProps={{ keepMounted: false }}
                onClose={() => dispatch({ type: 'SET_MENU_EXPANDED', payload: false })}
                open={state.isMenuExpanded}
              >
                <MainDrawer />
              </AppDrawer>
            </motion.div>
          )}
        </AnimatePresence>
        <Stack
          sx={{
            height: '100%',
            width: '100%',
            flex: 1,
            position: 'relative',
            minWidth: 0,
            overflow: 'clip',
          }}
        >
          <AnimatePresence>
            {!vinyl && (
              <motion.div
                key="library"
                style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}
                {...fade}
              >
                <Box height="32px">&nbsp;</Box>
                <Grid
                  component={Paper}
                  borderRadius={'0.5rem 0rem 0rem 0.5rem'}
                  sx={{
                    height: '100%',
                    flex: 1,
                    width: 'calc(100% + 1px)',
                    maxWidth: 'none',
                    minWidth: 0,
                    p: 0,
                    m: '0 -1px -1px 0',
                    border: theme => `1px solid ${theme.palette.surfaces.glassBorder}`,
                    overflow: 'hidden',
                  }}
                  container
                >
                  <Grid
                    xs={12}
                    sx={{
                      height: '100%',
                      maxHeight: 'calc(100vh - 32px)',
                      borderTopLeftRadius: '0.5rem',
                      flex: 1,
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      p: 0,
                      m: 0,
                    }}
                  >
                    {outlet}
                  </Grid>
                </Grid>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.div
            animate={{
              y: isPhone
                ? state.isPlayerBarVisible
                  ? -220
                  : 200
                : state.isPlayerBarVisible
                  ? -220
                  : 0,
            }}
            transition={{ type: isPhone ? 'tween' : 'spring' }}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: isPhone ? -220 : -200,
              zIndex: 10,
              width: '100%',
              display: vinyl ? 'none' : 'flex',
              justifyContent: 'center',
              pointerEvents: 'auto',
            }}
          >
            <Box
              ref={barRef}
              sx={{
                width: '100%',
                margin: 'auto',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <PlayBar />
            </Box>
          </motion.div>
          {/* Expand tab shown when track is loaded but playbar is hidden */}
          {state.track && !state.isPlayerBarVisible && !vinyl && (
            <Box
              sx={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 11,
                display: 'flex',
                justifyContent: 'center',
                pointerEvents: 'auto',
              }}
            >
              <IconButton
                size="small"
                onClick={() => dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true })}
                title="Show player bar"
                sx={{
                  backdropFilter: 'blur(20px)',
                  backgroundColor: theme => alpha(theme.palette.common.black, 0.25),
                  borderRadius: '8px 8px 0 0',
                  px: 4,
                  py: 0.25,
                  '&:hover': {
                    backgroundColor: theme => alpha(theme.palette.common.black, 0.45),
                  },
                }}
              >
                <KeyboardArrowUpRounded fontSize="small" />
              </IconButton>
            </Box>
          )}
        </Stack>
      </Box>
      {/* Above the drawer (1200) and under the fading title bar (1300). */}
      <AnimatePresence initial={false}>
        {vinyl && (
          <motion.div
            key="deck"
            style={{ position: 'absolute', inset: 0, zIndex: 1250 }}
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{
              opacity: 1,
              scale: 1,
              transition: { duration: 0.45, ease: [0.3, 0.7, 0.2, 1] },
            }}
            exit={{
              opacity: 0,
              scale: 1.015,
              transition: { duration: 0.4, ease: [0.4, 0, 0.6, 1] },
            }}
          >
            {outlet}
          </motion.div>
        )}
      </AnimatePresence>
      <SearchDialog />
      <Snackbar
        open={!!playbackError}
        autoHideDuration={6000}
        onClose={() => setPlaybackError(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" variant="filled" onClose={() => setPlaybackError(null)}>
          {playbackError}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Layout;
