import React, { useRef, useState } from 'react';
import { ipcRenderer } from 'electron';
import { Box, Button, List, ListItemButton, ListItemText, Stack, Typography } from '@mui/material';
import FloatingScrollbar from '../components/FloatingScrollbar';
import KeyCaps from '../components/KeyCaps';
import { navItemSx } from '../components/MainDrawer';
import { IS_MAC, type ShortcutKeys } from '../utils/useKeyboardShortcuts';
import { HELP_TOPICS, type HelpBlock } from './helpTopics';

const rich = (text: string) =>
  text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

// The macOS menu answers Cmd only, and the renderer's Ctrl shortcuts take Cmd too.
const onThisOs = (k: ShortcutKeys): ShortcutKeys =>
  IS_MAC && k.ctrl ? { ...k, ctrl: false, meta: true } : k;

function Block({ block }: { block: HelpBlock }) {
  if (typeof block === 'string') {
    return <Typography sx={{ mb: 1.5 }}>{rich(block)}</Typography>;
  }
  if ('h' in block) {
    return (
      <Typography variant="h6" component="h2" sx={{ mt: 3, mb: 1 }}>
        {block.h}
      </Typography>
    );
  }
  if ('list' in block) {
    return (
      <Box component="ul" sx={{ mt: 0, mb: 1.5, pl: 3 }}>
        {block.list.map(item => (
          <Typography key={item} component="li" sx={{ mb: 0.75 }}>
            {rich(item)}
          </Typography>
        ))}
      </Box>
    );
  }
  if ('code' in block) {
    return (
      <Box
        component="pre"
        sx={{
          mt: 0,
          mb: 1.5,
          p: 1.5,
          borderRadius: 1,
          bgcolor: 'action.hover',
          overflowX: 'auto',
          userSelect: 'text',
        }}
      >
        {block.code}
      </Box>
    );
  }
  if ('keys' in block) {
    return (
      <Box sx={{ mb: 1.5 }}>
        {block.keys.map(row => (
          <Stack
            key={row.does}
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            gap={2}
            sx={{ py: 1, borderBottom: 1, borderColor: 'divider' }}
          >
            <Typography>{row.does}</Typography>
            <Stack direction="row" alignItems="center" gap={1}>
              {row.keys.map((k, i) => (
                <React.Fragment key={i}>
                  {i > 0 && (
                    <Typography variant="body2" color="text.secondary">
                      or
                    </Typography>
                  )}
                  <KeyCaps shortcut={onThisOs(k)} />
                </React.Fragment>
              ))}
            </Stack>
          </Stack>
        ))}
      </Box>
    );
  }
  return (
    <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
      {block.links.map(link => (
        <Button
          key={link.url}
          variant="outlined"
          onClick={() => ipcRenderer.send('open-external', { url: link.url })}
        >
          {link.label}
        </Button>
      ))}
    </Stack>
  );
}

export default function Help() {
  const [id, setId] = useState(HELP_TOPICS[0].id);
  const topic = HELP_TOPICS.find(t => t.id === id) ?? HELP_TOPICS[0];
  const navRef = useRef<HTMLUListElement>(null);
  const articleRef = useRef<HTMLElement>(null);

  const open = (next: string) => {
    setId(next);
    articleRef.current?.scrollTo(0, 0);
  };

  return (
    <Box sx={{ display: 'flex', height: '100vh', pt: '32px' }}>
      <FloatingScrollbar targetRef={navRef} />
      {/* Sized to the longest title, so none wraps. */}
      <List
        ref={navRef}
        component="nav"
        aria-label="Help topics"
        sx={{ flexShrink: 0, overflowY: 'auto', p: 1, whiteSpace: 'nowrap' }}
      >
        {HELP_TOPICS.map(t => (
          <ListItemButton
            key={t.id}
            selected={t.id === id}
            onClick={() => open(t.id)}
            sx={navItemSx}
          >
            <ListItemText primary={t.title} />
          </ListItemButton>
        ))}
      </List>
      <FloatingScrollbar targetRef={articleRef} />
      <Box
        ref={articleRef}
        component="article"
        sx={{ flex: 1, minWidth: 0, overflowY: 'auto', px: 4, pt: 2, pb: 4, userSelect: 'text' }}
      >
        {/* The scrollbar tracks content height through this box; keep it mounted across topics. */}
        <Box>
          <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
            {topic.title}
          </Typography>
          {topic.body.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}
