import { useState } from 'react';

import PaletteIcon from '@mui/icons-material/Palette';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import type { ThemeColors } from '@scribear/theme-customization-store';

import { PRESET_THEMES } from '#src/config/preset-themes.js';

/**
 * Props for {@link PresetThemeSelector}.
 */
interface PresetThemeSelectorProps {
  // Callback invoked when the user clicks a preset theme swatch. Receives a ThemeColors object
  // containing backgroundColor, accentColor, and transcriptionColor to apply all three at once.
  applyPresetTheme: (theme: ThemeColors) => void;
  // Show the swatches in place instead of behind a popover button.
  inline?: boolean;
}

/**
 * Palette icon button that opens a popover grid of preset color themes.
 */
const PresetSwatches = ({
  applyPresetTheme,
}: {
  applyPresetTheme: (theme: ThemeColors) => void;
}) => (
  <Grid
    container
    spacing={2}
    sx={{
      padding: 0,
    }}
  >
    {PRESET_THEMES.map((theme) => (
      <Grid key={theme.id}>
        <Tooltip title={theme.name}>
          <ButtonBase
            aria-label={theme.name}
            onClick={() => {
              applyPresetTheme(theme);
            }}
            sx={{
              width: '48px',
              height: '48px',
              border: '2px solid',
              borderColor: theme.accentColor,
              backgroundColor: theme.backgroundColor,
              borderRadius: 1,
              // Neutral ring so the swatch boundary is always perceivable,
              // even when the accent border has near-zero contrast with the
              // swatch background (e.g. Pitch Black's black-on-black). SC 1.4.11
              boxShadow: (t) => `0 0 0 1px ${t.palette.divider}`,
            }}
          >
            <Typography
              variant="body2"
              aria-hidden="true"
              sx={{
                color: theme.transcriptionColor,
                fontWeight: 'bold',
                lineHeight: 1,
              }}
            >
              T
            </Typography>
          </ButtonBase>
        </Tooltip>
      </Grid>
    ))}
  </Grid>
);

export const PresetThemeSelector = ({
  applyPresetTheme,
  inline = false,
}: PresetThemeSelectorProps) => {
  const [themeSelectorAnchorEl, setThemeSelectorAnchorEl] =
    useState<HTMLButtonElement | null>(null);
  const isThemeSelectorOpen = Boolean(themeSelectorAnchorEl);

  const showPresetThemeSelector = (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    setThemeSelectorAnchorEl(event.currentTarget);
  };

  const hidePresetThemeSelector = () => {
    setThemeSelectorAnchorEl(null);
  };

  const handleApplyPresetTheme = (theme: ThemeColors) => {
    applyPresetTheme(theme);
    hidePresetThemeSelector();
  };

  if (inline) {
    return (
      <Stack spacing={1}>
        <Typography>Preset Themes</Typography>
        <PresetSwatches applyPresetTheme={applyPresetTheme} />
      </Stack>
    );
  }

  return (
    <Stack
      direction="row"
      sx={{
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <Typography>Preset Themes</Typography>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          width: '8em',
        }}
      >
        <Tooltip title="View Preset Themes">
          <IconButton
            color="inherit"
            aria-label="View Preset Themes"
            aria-haspopup="true"
            aria-expanded={isThemeSelectorOpen}
            onClick={showPresetThemeSelector}
          >
            <PaletteIcon />
          </IconButton>
        </Tooltip>
      </Box>
      <Popover
        open={isThemeSelectorOpen}
        anchorEl={themeSelectorAnchorEl}
        onClose={hidePresetThemeSelector}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Box sx={{ padding: 2, width: 280 }}>
          <PresetSwatches applyPresetTheme={handleApplyPresetTheme} />
        </Box>
      </Popover>
    </Stack>
  );
};
