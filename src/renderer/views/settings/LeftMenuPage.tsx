import React from 'react';
import { createPortal } from 'react-dom';
import { Box, Divider, IconButton, Tooltip, Typography, type Theme } from '@mui/material';
import { Icon } from '@iconify/react';
import { Reorder, useDragControls } from 'motion/react';
import dragIcon from '@iconify/icons-fluent/re-order-dots-vertical-24-regular';
import resetIcon from '@iconify/icons-fluent/arrow-reset-24-regular';
import addIcon from '@iconify/icons-fluent/add-24-regular';
import removeIcon from '@iconify/icons-fluent/dismiss-24-regular';
import XTSwitch from '../../components/XTSwitch';
import { TABLE_ACTIONS_SLOT_ID } from '../../components/PageToolbar';
import { DEFAULT_MENU_ORDER, MENU_ITEMS } from '../../components/menuItems';
import { arrangeMenu, isDivider, newDividerId } from '../../utils/leftMenu';
import { getLeftMenu, setLeftMenu } from '../../utils/LocStoreUtil';
import { DEFAULT_APP_SETTINGS } from '../../../config/app_settings';
import { insetSurface } from './settingsSx';

const ROW = 'left-menu-row';
const SEP = 'left-menu-separator';

/**
 * Each run of pages between separators is its own panel, and the separators sit in the
 * gaps, so the groups read as they will in the sidebar.
 */
const groupsSx = (theme: Theme) => {
  const line = `1px solid ${theme.palette.surfaces.glassBorder}`;
  const radius = `${theme.shape.borderRadius}px`;
  return {
    [`& .${ROW}`]: { bgcolor: insetSurface(theme), borderLeft: line, borderRight: line },
    [`& .${ROW} + .${ROW}`]: { borderTop: line },
    [`& .${ROW}:first-of-type, & .${SEP} + .${ROW}`]: {
      borderTop: line,
      borderTopLeftRadius: radius,
      borderTopRightRadius: radius,
    },
    [`& .${ROW}:last-of-type, & .${ROW}:has(+ .${SEP})`]: {
      borderBottom: line,
      borderBottomLeftRadius: radius,
      borderBottomRightRadius: radius,
    },
    [`& .${SEP}`]: { marginTop: theme.spacing(1.5), marginBottom: theme.spacing(1.5) },
  };
};

interface RowProps {
  id: string;
  shown: boolean;
  onShow: (_id: string, _shown: boolean) => void;
  onMove: (_id: string, _by: number) => void;
  onRemove: (_id: string) => void;
  onDrop: () => void;
}

function MenuRow({ id, shown, onShow, onMove, onRemove, onDrop }: RowProps) {
  const controls = useDragControls();
  const [dragging, setDragging] = React.useState(false);
  const item = MENU_ITEMS.get(id);
  const name = item?.title ?? 'Separator';
  return (
    <Reorder.Item
      value={id}
      as="div"
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => {
        setDragging(false);
        onDrop();
      }}
      className={item ? ROW : SEP}
      style={{ listStyle: 'none', position: 'relative' }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          minHeight: item ? 56 : 44,
          pl: 0.5,
          pr: 1.5,
          // Lifted off the panel while moving, so it reads above the rows it passes.
          ...(dragging && {
            bgcolor: insetSurface,
            borderRadius: 1,
            boxShadow: 6,
          }),
        }}
      >
        {/* The handle alone starts a drag, so a swipe over the rows still scrolls on touch. */}
        <Box
          role="button"
          tabIndex={0}
          aria-label={`Move ${name}`}
          onPointerDown={e => controls.start(e)}
          onKeyDown={e => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            onMove(id, e.key === 'ArrowUp' ? -1 : 1);
          }}
          sx={{
            width: 44,
            height: 44,
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            color: 'text.secondary',
            cursor: 'grab',
            touchAction: 'none',
          }}
        >
          <Icon icon={dragIcon} width={22} />
        </Box>
        {item ? (
          <>
            <Box sx={{ display: 'flex', opacity: shown ? 1 : 0.5 }}>
              <Icon icon={item.icon} width={24} />
            </Box>
            <Typography sx={{ flex: 1, minWidth: 0, opacity: shown ? 1 : 0.5 }}>
              {item.title}
            </Typography>
            <XTSwitch
              checked={shown}
              onChange={(_, next) => onShow(id, next)}
              inputProps={{ 'aria-label': `Show ${item.title}` }}
            />
          </>
        ) : (
          <>
            <Divider sx={{ flex: 1 }} />
            <Typography variant="caption" color="text.secondary">
              Separator
            </Typography>
            <Tooltip title="Remove separator">
              <IconButton
                aria-label="Remove separator"
                onClick={() => onRemove(id)}
                sx={{ width: 44, height: 44 }}
              >
                <Icon icon={removeIcon} width={20} />
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>
    </Reorder.Item>
  );
}

/** Settings › Display › Left menu customization. */
export default function LeftMenuPage() {
  const [saved] = React.useState(getLeftMenu);
  const [hidden, setHidden] = React.useState(saved.hidden);
  // arrangeMenu brings back a removed default separator; it's hidden, so leave it out.
  const [order, setOrder] = React.useState(() =>
    arrangeMenu(DEFAULT_MENU_ORDER, saved.order).filter(
      id => !(isDivider(id) && saved.hidden.includes(id))
    )
  );
  // onDragEnd fires from a render that may predate the last reorder.
  const orderRef = React.useRef(order);
  orderRef.current = order;

  const save = (nextOrder: string[], nextHidden: string[]) =>
    setLeftMenu({ order: nextOrder, hidden: nextHidden });

  const show = (id: string, shown: boolean) => {
    const next = shown ? hidden.filter(h => h !== id) : [...hidden, id];
    setHidden(next);
    save(orderRef.current, next);
  };

  const move = (id: string, by: number) => {
    const from = order.indexOf(id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= order.length) return;
    const next = order.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    setOrder(next);
    save(next, hidden);
  };

  const addSeparator = () => {
    const next = [newDividerId(), ...order];
    setOrder(next);
    save(next, hidden);
  };

  const removeSeparator = (id: string) => {
    const nextOrder = order.filter(x => x !== id);
    const nextHidden = DEFAULT_MENU_ORDER.includes(id) ? [...hidden, id] : hidden;
    setOrder(nextOrder);
    setHidden(nextHidden);
    save(nextOrder, nextHidden);
  };

  const defaults = DEFAULT_APP_SETTINGS.leftMenu;
  const isDefault =
    order.join() === DEFAULT_MENU_ORDER.join() &&
    [...hidden].sort().join() === [...defaults.hidden].sort().join();

  // The title row belongs to Settings, so the button reaches it the way LibraryTable's do.
  const [actionsSlot, setActionsSlot] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => setActionsSlot(document.getElementById(TABLE_ACTIONS_SLOT_ID)), []);

  return (
    <Box sx={{ pb: 4 }}>
      {actionsSlot &&
        createPortal(
          <>
            <Tooltip title="Add separator">
              <span>
                <IconButton aria-label="Add separator" onClick={addSeparator}>
                  <Icon icon={addIcon} width={24} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Restore defaults">
              <span>
                <IconButton
                  aria-label="Restore defaults"
                  disabled={isDefault}
                  onClick={() => {
                    setOrder([...DEFAULT_MENU_ORDER]);
                    setHidden(defaults.hidden);
                    save([...DEFAULT_MENU_ORDER], defaults.hidden);
                  }}
                >
                  <Icon icon={resetIcon} width={24} />
                </IconButton>
              </span>
            </Tooltip>
          </>,
          actionsSlot
        )}
      <Box sx={groupsSx}>
        <Reorder.Group
          axis="y"
          values={order}
          onReorder={setOrder}
          as="div"
          style={{ listStyle: 'none', margin: 0, padding: 0 }}
        >
          {order.map(id => (
            <MenuRow
              key={id}
              id={id}
              shown={!hidden.includes(id)}
              onShow={show}
              onMove={move}
              onRemove={removeSeparator}
              onDrop={() => save(orderRef.current, hidden)}
            />
          ))}
        </Reorder.Group>
      </Box>
    </Box>
  );
}
