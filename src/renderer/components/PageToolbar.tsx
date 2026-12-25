import React from 'react';
import { Box, Typography, AppBar, Toolbar } from '@mui/material';

/**
 * Portal target for a page's own title-row controls. LibraryTable and Settings'
 * sub-pages are siblings of this component, not children, so they reach the title
 * row through the DOM rather than by threading a toolbar prop through every view.
 */
export const TABLE_ACTIONS_SLOT_ID = 'xt-page-toolbar-actions';

function PageToolbar({ title, action }: { title: React.ReactNode; action?: React.ReactNode }) {
  return (
    <AppBar
      position="sticky"
      color="transparent"
      sx={{
        borderRadius: 10,
        zIndex: 0,
        backgroundColor: theme =>
          theme.palette.mode === 'dark'
            ? theme.palette.surfaces.elevated
            : theme.palette.background.paper,
      }}
      elevation={0}
    >
      <Toolbar sx={{ py: '1rem', px: '2rem', justifyContent: 'space-between' }} disableGutters>
        <Typography
          variant="h4"
          sx={{
            fontFamily: 'Roboto',
            fontStyle: 'normal',
            fontWeight: '400',
            lineHeight: 'normal',
            ...(typeof title === 'string' && {
              minWidth: 0,
              overflow: { xs: 'hidden', lg: 'visible' },
              textOverflow: 'ellipsis',
              whiteSpace: { xs: 'nowrap', lg: 'normal' },
            }),
          }}
        >
          {title}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
          <Box id={TABLE_ACTIONS_SLOT_ID} sx={{ display: 'flex', alignItems: 'center' }} />
          {action}
        </Box>
      </Toolbar>
    </AppBar>
  );
}

export default PageToolbar;
