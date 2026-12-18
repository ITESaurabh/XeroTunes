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
import { Theme } from '@mui/material/styles';
import { AnimatePresence, motion } from 'motion/react';

/** Shared with the Help window's topic list. */
export const navItemSx: SxProps<Theme> = {
  borderRadius: (theme: Theme) => theme.shape.borderRadius,
  mb: 1,
  // MUI's default selected state is a neutral grey wash, which turns muddy
  // over a tinted surface. Tint with the primary so the active item reads.
  '&.Mui-selected, &.Mui-selected:hover': {
    bgcolor: 'surfaces.selection',
    color: 'primary.main',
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
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    boxShadow: theme.shadows[1],
    fontSize: 16,
    borderRadius: 50,
    margin: 0,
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
          '& ul': { padding: 0 },
          '&::-webkit-scrollbar': { display: 'none' },
          msOverflowStyle: 'none',
        }}
        subheader={<li />}
      >
        <ListSubheader
          disableGutters
          sx={{
            borderRadius: 100,
            backgroundColor: 'background.default',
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
      <List sx={{ flexShrink: 0, p: 1, overflow: 'hidden' }}>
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
                bgcolor: theme =>
                  match
                    ? alpha(theme.palette.primary.main, 0.18)
                    : alpha(theme.palette.text.primary, 0.07),
                color: match ? 'primary.main' : 'text.secondary',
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
