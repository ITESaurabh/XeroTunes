import React from 'react';
import {
  alpha,
  Box,
  Dialog,
  DialogContent,
  Stack,
  Typography,
  Grow,
  useMediaQuery,
  Theme,
  SxProps,
} from '@mui/material';
import FloatingScrollbar from './FloatingScrollbar';

interface AppDialogProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  headerAction?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  fullWidth?: boolean;
  fullScreenOnMobile?: boolean;
  scroll?: 'paper' | 'body';
  dividers?: boolean;
  contentSx?: SxProps<Theme>;
  onEntered?: () => void;
  onExited?: () => void;
}

const AppDialog: React.FC<AppDialogProps> = ({
  open,
  onClose,
  title,
  headerAction,
  actions,
  children,
  maxWidth = 'sm',
  fullWidth = true,
  fullScreenOnMobile = true,
  scroll = 'paper',
  dividers = true,
  contentSx,
  onEntered,
  onExited,
}) => {
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'));
  const contentRef = React.useRef<HTMLDivElement>(null);
  // Grow's scale skews the rail's measurements and nothing re-measures after it.
  const [entered, setEntered] = React.useState(false);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={maxWidth}
      fullWidth={fullWidth}
      fullScreen={fullScreenOnMobile ? isPhone : false}
      scroll={scroll}
      onClick={e => e.stopPropagation()}
      onMouseDown={e => e.stopPropagation()}
      sx={{ mt: 4, zIndex: (theme: Theme) => theme.zIndex.drawer + 1 }}
      PaperProps={{
        sx: {
          flex: 1,
          overflow: 'hidden',
        },
      }}
      slotProps={{
        backdrop: {
          sx: {
            backgroundColor: (theme: Theme) => theme.palette.surfaces.scrim,
            backdropFilter: 'blur(2px)',
          },
        },
      }}
      TransitionComponent={Grow}
      TransitionProps={{
        onEntered: () => {
          setEntered(true);
          onEntered?.();
        },
        onExit: () => setEntered(false),
        onExited,
      }}
    >
      {(title || headerAction) && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            pt: 1.5,
            px: 1.5,
          }}
        >
          <Typography variant="body1" sx={{ fontWeight: 600, pl: 0.5, fontSize: 18 }}>
            {title}
          </Typography>
          {headerAction}
        </Stack>
      )}

      {entered && <FloatingScrollbar targetRef={contentRef} />}
      <DialogContent
        ref={contentRef}
        dividers={dividers}
        sx={{
          borderColor: (theme: Theme) => theme.palette.surfaces.glassBorder,
          borderTop: 'none',
          p: 2,
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          ...contentSx,
        }}
      >
        {children}
      </DialogContent>

      {actions && (
        <Box
          sx={{
            p: 1.5,
            display: 'grid',
            gridAutoFlow: 'column',
            gridAutoColumns: '1fr',
            alignItems: 'center',
            gap: 1,
            // Translucent, so the dialog's acrylic shows through.
            backgroundColor: (theme: Theme) => alpha(theme.palette.surfaces.listHeader, 0.6),
            '& .MuiButton-root': { width: '100%' },
            // An outline alone disappears against the tinted footer.
            '& .MuiButton-outlined.MuiButton-colorPrimary': {
              color: 'text.primary',
              bgcolor: 'surfaces.elevated',
              borderColor: 'divider',
              '&:hover': {
                bgcolor: 'surfaces.elevated',
                borderColor: 'divider',
                backgroundImage: (theme: Theme) =>
                  `linear-gradient(${theme.palette.action.hover}, ${theme.palette.action.hover})`,
              },
              '&.Mui-disabled': { color: 'action.disabled' },
            },
          }}
        >
          {actions}
        </Box>
      )}
    </Dialog>
  );
};

export default AppDialog;
