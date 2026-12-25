import Slider from '@mui/material/Slider';
import { alpha, styled } from '@mui/material/styles';

/** The play bar's slider: thin track, light thumb. Tag Manager's preview uses it too. */
const VolumeSlider = styled(Slider)(({ theme }) => ({
  color: theme.palette.primary.main,
  height: 4,
  transition: 'color 0.2s ease-in-out',
  '& .MuiSlider-track': { border: 'none' },
  '& .MuiSlider-rail': { opacity: 0.28 },
  '& .MuiSlider-thumb': {
    width: 14,
    height: 14,
    backgroundColor: theme.palette.text.primary,
    transition: '0.3s cubic-bezier(.47,1.64,.41,.8)',
    '&:before': { boxShadow: '0 2px 12px 0 rgba(0,0,0,0.4)' },
    '&:hover, &.Mui-focusVisible': {
      boxShadow: `0px 0px 0px 8px ${alpha(theme.palette.text.primary, 0.16)}`,
    },
    '&.Mui-active': { width: 16, height: 16 },
  },
}));

export default VolumeSlider;
