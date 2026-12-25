import React, { useContext } from 'react';
import List from '@mui/material/List';
import {
  alpha,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Divider,
  useMediaQuery,
  Box,
  Collapse,
  LinearProgress,
  Typography,
  CircularProgress,
  Tooltip,
  Zoom,
  styled,
  TooltipProps,
  tooltipClasses,
  type SxProps,
} from '@mui/material';
import SearchBar from './SearchBar';
import FloatingScrollbar from './FloatingScrollbar';
import { Link, useMatch, useResolvedPath } from 'react-router';
import { Icon } from '@iconify/react';
import settingsIcon from '@iconify/icons-fluent/settings-24-regular';
import settingsActiveIcon from '@iconify/icons-fluent/settings-24-filled';
import { store } from '../utils/store';
import { DEFAULT_MENU_ORDER, MENU_ITEMS, type MenuItem } from './menuItems';
import { arrangeMenu, isDivider, visibleMenu } from '../utils/leftMenu';
import { getLeftMenu, LEFT_MENU_EVENT } from '../utils/LocStoreUtil';
import { useMoodScan } from '../utils/moodScan';
import { Theme } from '@mui/material/styles';
import { AnimatePresence, motion } from 'motion/react';

/** Shared with the Help window's topic list. */
export const navItemSx: SxProps<Theme> = {
  borderRadius: (theme: Theme) => theme.shape.borderRadius,
  mb: 1,
  // Label stays neutral: accent text on the accent tint is too much of one colour.
  '&.Mui-selected, &.Mui-selected:hover': {
    bgcolor: 'surfaces.selection',
  },
};

interface MainDrawerProps {
  tempDrawer?: boolean;
}

interface CustomLinkProps {
  item: MenuItem;
  stat?: number;
  showStat?: boolean;
  menuExpanded?: boolean;
  disabled?: boolean;
  [key: string]: unknown;
}

const MenuTooltip = styled(({ className, ...props }: TooltipProps) => (
  <Tooltip {...props} classes={{ popper: className }} />
))(({ theme }) => ({
  [`& .${tooltipClasses.tooltip}`]: {
    color: theme.palette.text.primary,
    boxShadow: theme.shadows[1],
    fontSize: 16,
    borderRadius: 50,
    margin: 0,
    maxWidth: 'none',
    paddingInline: 16,
  },
}));

function MainDrawer({ tempDrawer }: MainDrawerProps) {
  const { state, dispatch } = useContext(store);
  const navScrollRef = React.useRef<HTMLUListElement | null>(null);
  const { isScanningLibrary, isSyncing, scanMode, scanProgress, libraryStats, isMenuExpanded } =
    state;
  const libraryBusy = (isScanningLibrary && scanMode !== 'quick') || isSyncing;

  const [leftMenu, setLeftMenuState] = React.useState(getLeftMenu);
  React.useEffect(() => {
    const onChange = () => setLeftMenuState(getLeftMenu());
    window.addEventListener(LEFT_MENU_EVENT, onChange);
    return () => window.removeEventListener(LEFT_MENU_EVENT, onChange);
  }, []);
  const shown = React.useMemo(
    () => visibleMenu(arrangeMenu(DEFAULT_MENU_ORDER, leftMenu.order), leftMenu.hidden),
    [leftMenu]
  );

  // The counts restart at each server, so the label says which one this is.
  const scanLabel = (() => {
    if (!isSyncing) return 'Scanning…';
    const at = scanProgress?.source;
    return at && at.count > 1 ? `Syncing ${at.index}/${at.count}` : 'Syncing…';
  })();

  // No room to name the server, so the colour is what says the run moved on.
  const accent = scanProgress?.source?.accent ?? null;
  const accentSx = accent
    ? { color: accent, '& .MuiLinearProgress-bar': { bgcolor: accent } }
    : undefined;

  const toggleDrawer = () => {
    dispatch({ type: 'SET_MENU_EXPANDED', payload: !state.isMenuExpanded });
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        opacity: state.isWindowFocused ? 1 : 0.75,
        transition: state.isWindowFocused ? 'opacity 0.05s ease-out' : 'opacity 0.3s ease-out',
      }}
    >
      <FloatingScrollbar targetRef={navScrollRef} />
      <List
        ref={navScrollRef}
        sx={{
          width: '100%',
          position: 'relative',
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          overflowX: 'hidden',
          p: 1,
          pt: 0,
          // Keeps an item focused by keyboard clear of the search bar and both fades.
          scrollPadding: '64px 0 16px',
          // A mask on the phone sheet: the blur strips below show as grey bands on its acrylic.
          ...(tempDrawer && { maskImage: 'linear-gradient(to top, transparent, black 16px)' }),
          '& ul': { padding: 0 },
          '&::-webkit-scrollbar': { display: 'none' },
          msOverflowStyle: 'none',
        }}
        subheader={<li />}
      >
        <ListSubheader
          disableGutters
          sx={{
            // Plus 7px under the title bar's logo, this matches the 16px below the bar. As list
            // padding it would push the pinned bar down too.
            mt: '9px',
            backgroundColor: 'transparent',
            // Fades items behind the bar. Ends at the first item, so it shows only on scroll.
            ...(!tempDrawer && {
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '0 -8px -16px',
                zIndex: -1,
                pointerEvents: 'none',
                bgcolor: theme => alpha(theme.palette.background.default, 0.8),
                backdropFilter: 'blur(6px)',
                maskImage: 'linear-gradient(to top, transparent, black 16px)',
                '@media (prefers-reduced-transparency: reduce)': {
                  bgcolor: 'background.default',
                  backdropFilter: 'none',
                },
              },
            }),
          }}
        >
          <SearchBar
            open={state.isMenuExpanded}
            tempDrawer={tempDrawer}
            toggleDrawer={toggleDrawer}
          />
        </ListSubheader>
        {shown.map(id => {
          if (isDivider(id)) return <Divider key={id} sx={{ mb: 1 }} />;
          const item = MENU_ITEMS.get(id);
          return (
            item && (
              <CustomLink
                key={id}
                item={item}
                stat={item.statKey && libraryStats ? libraryStats[item.statKey] : undefined}
                showStat={isMenuExpanded}
                menuExpanded={isMenuExpanded}
                disabled={libraryBusy}
              />
            )
          );
        })}
      </List>
      {/* Fades items out above Settings; the list's last 16px are empty, so the last item clears
          it. A mask on the list would stop the search bar's blur from seeing the items. */}
      {!tempDrawer && (
        <Box
          sx={{
            flexShrink: 0,
            height: 16,
            mt: '-16px',
            position: 'relative',
            zIndex: 1,
            pointerEvents: 'none',
            bgcolor: 'background.default',
            backdropFilter: 'blur(6px)',
            maskImage: 'linear-gradient(to bottom, transparent, black)',
            '@media (prefers-reduced-transparency: reduce)': { backdropFilter: 'none' },
          }}
        />
      )}
      {/* No bottom padding: Settings' own 8px margin already matches the gap above it. */}
      <List sx={{ flexShrink: 0, p: 1, pb: 0, overflow: 'hidden' }}>
        {/* Scan progress banner */}
        <AnimatePresence>
          {isScanningLibrary && (
            <motion.div
              key="scan-banner"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <Box
                sx={{
                  px: 2,
                  py: 0.5,
                  mb: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  borderRadius: 2,
                  bgcolor: 'action.hover',
                  borderColor: 'divider',
                  ...(!state.isMenuExpanded && {
                    px: 0,
                    py: 0,
                    height: 40,
                  }),
                }}
              >
                {state.isMenuExpanded ? (
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <LinearProgress
                      variant={
                        scanProgress && scanProgress.total > 0 ? 'determinate' : 'indeterminate'
                      }
                      value={
                        scanProgress && scanProgress.total > 0
                          ? Math.round((scanProgress.processed / scanProgress.total) * 100)
                          : undefined
                      }
                      sx={{ borderRadius: 2, height: 4, ...accentSx }}
                    />
                  </Box>
                ) : (
                  <Box
                    sx={{
                      flex: 1,
                      alignItems: 'center',
                      display: 'flex',
                      justifyContent: 'center',
                    }}
                  >
                    <CircularProgress
                      variant={
                        scanProgress && scanProgress.total > 0 ? 'determinate' : 'indeterminate'
                      }
                      value={
                        scanProgress && scanProgress.total > 0
                          ? Math.round((scanProgress.processed / scanProgress.total) * 100)
                          : undefined
                      }
                      size={20}
                      sx={accentSx}
                    />
                  </Box>
                )}
                <Typography
                  variant="caption"
                  title={scanLabel}
                  sx={{
                    flexShrink: 1,
                    minWidth: 0,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    opacity: 0.7,
                    display: state.isMenuExpanded ? 'block' : 'none',
                  }}
                >
                  {scanLabel}
                </Typography>
              </Box>
            </motion.div>
          )}
        </AnimatePresence>
        <MoodScanLink menuExpanded={isMenuExpanded} disabled={libraryBusy} />
        <CustomLink
          item={{
            id: 'settings',
            title: 'Settings',
            href: '/main_window/settings',
            icon: settingsIcon,
            iconActive: settingsActiveIcon,
          }}
          menuExpanded={isMenuExpanded}
          disabled={libraryBusy}
        />
      </List>
    </Box>
  );
}

/** Explains the progress bar on the Dock or taskbar icon. */
function MoodScanLink({ menuExpanded, disabled }: { menuExpanded: boolean; disabled: boolean }) {
  const { status, done, total } = useMoodScan();
  const isPhone = useMediaQuery(({ breakpoints }: Theme) => breakpoints.down('md'));
  const { dispatch } = useContext(store);
  const title = 'Analysing song moods';
  const count = `${done} of ${total} tracks`;

  return (
    // Every launch passes through 'downloading', even with nothing to analyse.
    <Collapse in={status === 'running' && done < total} unmountOnExit>
      <MenuTooltip
        title={`${title}: ${count}`}
        placement="right"
        TransitionComponent={Zoom}
        disableFocusListener={menuExpanded}
        disableHoverListener={menuExpanded}
        disableTouchListener={menuExpanded}
      >
        <ListItemButton
          component={Link}
          to="/main_window/settings?page=smart"
          className="no-drag"
          sx={navItemSx}
          disabled={disabled}
          onClick={() => {
            if (isPhone) dispatch({ type: 'SET_MENU_EXPANDED', payload: false });
          }}
        >
          <ListItemIcon aria-hidden sx={{ mr: -1, position: 'relative' }}>
            <CircularProgress
              variant="determinate"
              value={100}
              size="1.5rem"
              sx={{ position: 'absolute', color: 'action.disabledBackground' }}
            />
            <CircularProgress
              variant="determinate"
              value={total ? (done / total) * 100 : 0}
              size="1.5rem"
            />
          </ListItemIcon>
          <ListItemText primary={title} secondary={count} sx={{ my: 0 }} />
        </ListItemButton>
      </MenuTooltip>
    </Collapse>
  );
}

function CustomLink({ item, stat, showStat, menuExpanded, disabled, ...props }: CustomLinkProps) {
  const resolved = useResolvedPath(item.href ?? '');
  const isPhone = useMediaQuery(({ breakpoints }: Theme) => breakpoints.down('md'));
  const { dispatch } = useContext(store);
  const routeMatch = useMatch({ path: resolved.pathname, end: item.href === '/main_window' });
  const match = item.href ? routeMatch : null;

  return (
    <>
      <MenuTooltip
        title={item.title}
        placement="right"
        TransitionComponent={Zoom}
        disableFocusListener={menuExpanded}
        disableHoverListener={menuExpanded}
        disableTouchListener={menuExpanded}
      >
        <ListItemButton
          {...(item.href ? { component: Link, to: item.href } : {})}
          className="no-drag"
          sx={navItemSx}
          selected={!!match}
          disabled={disabled}
          onClick={() => {
            item.onOpen?.();
            if (isPhone) dispatch({ type: 'SET_MENU_EXPANDED', payload: false });
          }}
          {...props}
        >
          <ListItemIcon sx={{ mr: -1, color: match ? 'primary.main' : 'text.primary' }}>
            <Icon icon={match ? item.iconActive : item.icon} height={'1.5rem'} />
          </ListItemIcon>
          <ListItemText primary={item.title} />
          {showStat && stat !== undefined && stat > 0 && (
            <Typography
              variant="caption"
              sx={{
                ml: 1,
                px: 1,
                py: 0.25,
                borderRadius: 10,
                bgcolor: theme => alpha(theme.palette.text.primary, 0.07),
                color: match ? 'text.primary' : 'text.secondary',
                fontWeight: 600,
                minWidth: 24,
                textAlign: 'center',
                flexShrink: 0,
              }}
            >
              {stat}
            </Typography>
          )}
        </ListItemButton>
      </MenuTooltip>
    </>
  );
}

export default MainDrawer;
