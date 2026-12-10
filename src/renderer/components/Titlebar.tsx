import { memo, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  alpha,
  Box,
  Button,
  styled,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
  Drawer,
  Tooltip,
} from '@mui/material';
import { keyframes } from '@emotion/react';
import { useNavigate, useLocation, useNavigationType } from 'react-router';
import { Theme } from '@mui/material/styles';
import ButtonBase, { ButtonBaseProps } from '@mui/material/ButtonBase';
import { sendMessageToNode } from '../../main/utils/renProcess';
import { OS_WINDOWS, APP_NAME, APP_EDITION, OS_MAC } from '../../config/constants';
import arrowleftIcon from '@iconify/icons-fluent/arrow-left-20-filled';
import minimizeIcon from '@iconify/icons-fluent/minimize-16-regular';
import maximizeIcon from '@iconify/icons-fluent/maximize-16-regular';
import restoreIcon from '@iconify/icons-fluent/square-multiple-16-regular';
import restoreKdeIcon from '@iconify/icons-fluent/diamond-16-regular';
import closeIcon from '@iconify/icons-fluent/dismiss-16-regular';
import castFilledIcon from '@iconify/icons-fluent/cast-24-filled';
import chevronDownIcon from '@iconify/icons-fluent/chevron-down-16-regular';
import chevronUpIcon from '@iconify/icons-fluent/chevron-up-16-regular';
import menuIcon from '@iconify/icons-fluent/line-horizontal-3-20-filled';
import downloadIcon from '@iconify/icons-fluent/arrow-download-16-filled';
import restartIcon from '@iconify/icons-fluent/arrow-clockwise-16-filled';
import incognitoIcon from '@iconify/icons-fluent/incognito-20-filled';
import AppIcon from 'svg-react-loader?name=AppIcon!../../assets/logo.svg';
import { Icon } from '@iconify/react';
import { store } from '../utils/store';
import { CAST_STOP_EVENT } from '../utils/LocStoreUtil';
import { confirmNavigation } from '../utils/navGuard';
import MainDrawer from './MainDrawer';
import { runUpdate, useUpdateStatus } from '../utils/useUpdateStatus';
import { setPrivateMode, usePrivateMode } from '../utils/privateMode';
import type { UpdateStatus } from '../../main/modules/updateCheck';
import { TitleBarStyle } from '../../config/app_settings';
import GnomeCloseIcon from 'svg-react-loader?name=GnomeCloseIcon!../../assets/icons/gnome-close.svg';
import GnomeMinimizeIcon from 'svg-react-loader?name=GnomeMinimizeIcon!../../assets/icons/gnome-minimize.svg';
import GnomeResizeIcon from 'svg-react-loader?name=GnomeResizeIcon!../../assets/icons/gnome-resize.svg';

import os from 'os';

interface NavButtonsProps extends ButtonBaseProps {
  closeButton?: boolean;
}

const NavButtons = styled(ButtonBase, {
  shouldForwardProp: prop => prop !== 'closeButton',
})<NavButtonsProps>(({ theme, closeButton }) => ({
  height: '100%',
  width: '46px',
  transition: 'background-color 0.1s ease-in-out',
  cursor: 'default',
  '&:hover': {
    backgroundColor: closeButton
      ? theme.palette.error.main
      : alpha(theme.palette.text.primary, 0.05),
  },
}));

const KdeButton = styled(ButtonBase, {
  shouldForwardProp: prop => prop !== 'closeButton',
})<NavButtonsProps>(({ theme, closeButton }) => ({
  height: 20,
  width: 20,
  padding: 2,
  borderRadius: '50%',
  transition: 'background-color 0.1s ease-in-out',
  cursor: 'default',
  '&:hover': {
    backgroundColor: closeButton
      ? theme.palette.error.main
      : alpha(theme.palette.text.primary, 0.12),
  },
}));

const castBlink = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
`;

const TitlePill = styled(ButtonBase)(({ theme }) => {
  const accent = theme.palette.primary.main;
  return {
    height: 22,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '0 10px',
    marginRight: 10,
    borderRadius: 999,
    cursor: 'default',
    color: accent,
    fontFamily: 'Roboto',
    fontSize: 12,
    fontWeight: 500,
    lineHeight: 1,
    backgroundColor: alpha(accent, 0.14),
    transition: 'background-color 0.1s ease-in-out',
    '&:hover': { backgroundColor: alpha(accent, 0.26) },
    '& .cast-pill-icon': { animation: `${castBlink} 2s ease-in-out infinite` },
    '& .pill-label': {
      maxWidth: 140,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
  };
});

const UPDATE_LABELS: Partial<Record<UpdateStatus['state'], string>> = {
  available: 'Update',
  downloading: 'Updating…',
  ready: 'Restart to update',
};

function resolveEffectiveStyle(style: TitleBarStyle, currOs: string): TitleBarStyle {
  if (style === 'default') {
    if (currOs === OS_MAC) return 'mac';
    if (currOs === OS_WINDOWS) return 'windows';
    return 'linux-gnome';
  }
  if (style === 'mac' && currOs !== OS_MAC) return 'mac-fake';
  return style;
}

export const gnomeCircleBgFor = (theme: Theme) => alpha(theme.palette.text.primary, 0.12);
export const gnomeIconFilterFor = (theme: Theme) =>
  theme.palette.mode === 'dark' ? 'brightness(0) invert(1)' : 'brightness(0)';

const circleSx = (bgColor: string, hoverFilter: string, size = 12) => ({
  borderRadius: '50%',
  width: size,
  height: size,
  bgcolor: bgColor,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  transition: 'filter 0.1s',
  cursor: 'default',
  '&:hover': { filter: hoverFilter },
});

interface TitlebarProps {
  /** Onboarding chrome: window controls only, no nav menu or back button. */
  minimal?: boolean;
  /** A second window's name, shown in place of the app name and edition. */
  title?: string;
  /** No fill of its own, so the window's page shows through and the two read as one. */
  transparent?: boolean;
}

const Titlebar = memo(({ minimal = false, title, transparent = false }: TitlebarProps) => {
  const currOs = os.type();
  const isPhone = useMediaQuery(({ breakpoints }: Theme) => breakpoints.down('md'));
  const theme = useTheme();
  const { state, dispatch } = useContext(store);
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const update = useUpdateStatus();
  const updateLabel = minimal ? undefined : UPDATE_LABELS[update.state];
  const privateMode = usePrivateMode();

  const effectiveStyle = useMemo(
    () => resolveEffectiveStyle(state.titleBarStyle, currOs),
    [state.titleBarStyle, currOs]
  );
  const gnomeCircleBg = gnomeCircleBgFor(theme);
  const gnomeIconFilter = gnomeIconFilterFor(theme);

  // Full screen has nothing to drag or close, and macOS hides the traffic lights.
  const chromeless = state.isFullScreen;
  const showControls = !chromeless;
  const hasRightControls =
    showControls && (effectiveStyle === 'windows' || effectiveStyle === 'linux-kde');

  const inactiveChromeSx = {
    opacity: state.isWindowFocused ? 1 : 0.75,
    transition: state.isWindowFocused ? 'opacity 0.05s ease-out' : 'opacity 0.3s ease-out',
  };

  // Track how many PUSH entries are in our in-app history stack.
  const [navDepth, setNavDepth] = useState(0);
  const isFirstRender = useRef(true);
  // The router's index into the history stack. A POP can move several entries at once
  // (a Settings breadcrumb goes back two), or forward.
  const historyIdx = useRef<number | undefined>(window.history.state?.idx);
  useEffect(() => {
    const idx: number | undefined = window.history.state?.idx;
    const moved =
      idx !== undefined && historyIdx.current !== undefined ? idx - historyIdx.current : -1;
    historyIdx.current = idx;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (navigationType === 'PUSH') {
      setNavDepth(d => d + 1);
    } else if (navigationType === 'POP') {
      setNavDepth(d => Math.max(0, d + moved));
    }
  }, [location.key, navigationType]);

  const canGoBack = navDepth > 0;

  // Lyric Studio replaces the library navigation with a rail of its own and
  // renders that into the same drawer, so the menu button there must not also
  // open this one on top of it.
  const inTakeover = location.pathname.startsWith('/lyric-studio');

  const toggleDrawer = () => {
    dispatch({ type: 'SET_MENU_EXPANDED', payload: !state.isMenuExpanded });
  };

  // Vinyl mode draws its own strip; this one fades and is dropped once gone.
  const inVinyl = location.pathname === '/main_window/vinyl';
  const [gone, setGone] = useState(inVinyl);
  useEffect(() => {
    if (!inVinyl) {
      setGone(false);
      return;
    }
    const t = setTimeout(() => setGone(true), 300);
    return () => clearTimeout(t);
  }, [inVinyl]);
  if (inVinyl && gone) return null;

  return (
    <>
      {isPhone && !minimal && !inTakeover && (
        <Drawer
          open={state.isMenuExpanded}
          PaperProps={{
            style: {
              paddingTop: '32px',
              width: '100%',
              maxWidth: 320,
              backgroundColor:
                theme.palette.mode === 'dark'
                  ? theme.palette.surfaces.control
                  : theme.palette.background.paper,
              overflow: 'hidden',
              borderRight: 'none',
            },
          }}
          onClose={() => dispatch({ type: 'SET_MENU_EXPANDED', payload: false })}
        >
          <MainDrawer tempDrawer />
        </Drawer>
      )}
      <Box
        className={`${hasRightControls ? 'title-bar title-bar_windows' : 'title-bar title-bar_unix'} ${inVinyl ? 'title-bar_leaving' : 'title-bar_arriving'}`}
        sx={{
          bgcolor: transparent ? 'transparent' : 'background.default',
          height: '32px',
          pl: effectiveStyle === 'mac' && !chromeless ? 8.5 : 0,
          ...(chromeless && { WebkitAppRegion: 'no-drag' }),
        }}
      >
        <div className="tb-controls">
          {/* macOS fake traffic lights */}
          {showControls && effectiveStyle === 'mac-fake' && (
            <div className="traffic-light" style={inactiveChromeSx}>
              <div onClick={() => sendMessageToNode('closeWindow', null)} className="close-unix">
                close
              </div>
              <div onClick={() => sendMessageToNode('minimize', null)} className="mini-unix">
                minimise
              </div>
              <div onClick={() => sendMessageToNode('maximize', null)} className="res-unix">
                resize
              </div>
            </div>
          )}
          <Stack
            display={'flex'}
            alignItems={'center'}
            direction={'row'}
            sx={{ WebkitAppRegion: 'no-drag', ...inactiveChromeSx }}
            ml={'0.5rem'}
          >
            {!minimal && (
              <Button
                disabled={!canGoBack}
                // A screen holding unsaved work gets to object first.
                onClick={async () => {
                  if (await confirmNavigation()) navigate(-1);
                }}
                variant="text"
                sx={{ minWidth: '2.5rem', borderRadius: '0.4rem' }}
                size="small"
              >
                <Icon icon={arrowleftIcon} height="1.4em" />
              </Button>
            )}
            {isPhone && !minimal && (
              <Button
                onClick={toggleDrawer}
                variant="text"
                sx={{ minWidth: '2.5rem', borderRadius: '0.4rem' }}
                size="small"
              >
                <Icon icon={menuIcon} height="1.4em" />
              </Button>
            )}
          </Stack>
        </div>

        <Stack
          display={'flex'}
          alignItems={'center'}
          direction={'row'}
          spacing={'0.5rem'}
          ml={1}
          sx={inactiveChromeSx}
        >
          <AppIcon width={18} height={18} />
          <Typography
            sx={{
              color: 'primary.main',
              fontFamily: 'Roboto',
              fontSize: '14px',
              fontStyle: 'normal',
              fontWeight: '500',
              lineHeight: 'normal',
            }}
          >
            {title ?? APP_NAME}
          </Typography>
          {!title && (
            <Typography
              sx={{
                color: 'text.secondary',
                fontFamily: 'Roboto',
                fontSize: '12px',
                fontStyle: 'normal',
                fontWeight: '400',
                lineHeight: '16px',
              }}
            >
              {APP_EDITION}
            </Typography>
          )}
        </Stack>

        <Box flexGrow={1} />

        {/* Update notice, shared across all titlebar styles. */}
        {updateLabel && (
          <Tooltip
            arrow
            title={
              update.state === 'ready'
                ? `Restart ${APP_NAME} on version ${update.version}`
                : update.state === 'downloading'
                  ? `Downloading version ${update.version}`
                  : `Version ${update.version} is available`
            }
          >
            <TitlePill
              aria-label={updateLabel}
              onClick={runUpdate}
              sx={{ WebkitAppRegion: 'no-drag', ...inactiveChromeSx }}
            >
              <Icon icon={update.state === 'ready' ? restartIcon : downloadIcon} width={14} />
              {!isPhone && <span className="pill-label">{updateLabel}</span>}
            </TitlePill>
          </Tooltip>
        )}

        {/* Casting indicator, shared across all titlebar styles; click to stop. */}
        {state.isCasting && (
          <Tooltip
            arrow
            title={`Casting${state.castDeviceName ? ` to ${state.castDeviceName}` : ''} — click to stop`}
          >
            <TitlePill
              aria-label="Stop casting"
              onClick={() => window.dispatchEvent(new CustomEvent(CAST_STOP_EVENT))}
              sx={{ WebkitAppRegion: 'no-drag', ...inactiveChromeSx }}
            >
              <Icon icon={castFilledIcon} width={14} className="cast-pill-icon" />
              {!isPhone && <span className="pill-label">{state.castDeviceName || 'Casting'}</span>}
            </TitlePill>
          </Tooltip>
        )}

        {privateMode && (
          <Tooltip
            arrow
            title="Private mode: no scrobbling, Discord Presence, Playback History, play counts or online lyrics. Click to turn it off."
          >
            <TitlePill
              aria-label="Turn off private mode"
              onClick={() => setPrivateMode(false)}
              sx={{ WebkitAppRegion: 'no-drag', ...inactiveChromeSx }}
            >
              <Icon icon={incognitoIcon} width={14} />
              {!isPhone && <span className="pill-label">Private</span>}
            </TitlePill>
          </Tooltip>
        )}

        {/* Windows style controls */}
        {showControls && effectiveStyle === 'windows' && (
          <Box sx={{ WebkitAppRegion: 'no-drag', height: '100%', ...inactiveChromeSx }}>
            <NavButtons onClick={() => sendMessageToNode('minimize', null)}>
              <Icon icon={minimizeIcon} />
            </NavButtons>
            <NavButtons onClick={() => sendMessageToNode('maximize', null)}>
              <Icon icon={state.isMaximized ? restoreIcon : maximizeIcon} />
            </NavButtons>
            <NavButtons closeButton onClick={() => sendMessageToNode('closeWindow', null)}>
              <Icon icon={closeIcon} />
            </NavButtons>
          </Box>
        )}
        {/* GNOME style controls: dark circles with always-visible icons */}
        {showControls && effectiveStyle === 'linux-gnome' && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              mr: 0.28,
              gap: 1.6,
              WebkitAppRegion: 'no-drag',
              ...inactiveChromeSx,
            }}
          >
            <Box
              onClick={() => sendMessageToNode('minimize', null)}
              sx={circleSx(gnomeCircleBg, 'brightness(1.4)', 24)}
            >
              <GnomeMinimizeIcon
                width={15}
                height={14}
                viewBox="0 0 16 16"
                style={{ filter: gnomeIconFilter }}
              />
            </Box>
            <Box
              onClick={() => sendMessageToNode('maximize', null)}
              sx={circleSx(gnomeCircleBg, 'brightness(1.4)', 24)}
            >
              <GnomeResizeIcon
                width={11}
                height={13}
                viewBox="0 0 16 16"
                style={{ filter: gnomeIconFilter }}
              />
            </Box>
            <Box
              onClick={() => sendMessageToNode('closeWindow', null)}
              sx={circleSx(gnomeCircleBg, 'brightness(1.25)', 24)}
              mr={1}
            >
              <GnomeCloseIcon
                width={15}
                height={15}
                viewBox="0 0 16 16"
                style={{ filter: gnomeIconFilter }}
              />
            </Box>
          </Box>
        )}
        {/* KDE Plasma Breeze style: compact flat buttons, chevron icons */}
        {showControls && effectiveStyle === 'linux-kde' && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              WebkitAppRegion: 'no-drag',
              pr: 1,
              gap: '14px',
              ...inactiveChromeSx,
            }}
          >
            <KdeButton onClick={() => sendMessageToNode('minimize', null)}>
              <Icon icon={chevronDownIcon} width={16} />
            </KdeButton>
            <KdeButton onClick={() => sendMessageToNode('maximize', null)}>
              <Icon icon={state.isMaximized ? restoreKdeIcon : chevronUpIcon} width={16} />
            </KdeButton>
            <KdeButton closeButton onClick={() => sendMessageToNode('closeWindow', null)}>
              <Icon icon={closeIcon} width={16} />
            </KdeButton>
          </Box>
        )}
      </Box>
    </>
  );
});

Titlebar.displayName = 'Titlebar';

export default Titlebar;
