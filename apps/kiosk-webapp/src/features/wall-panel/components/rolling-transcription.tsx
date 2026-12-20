import { useMemo } from 'react';

import GraphicEqIcon from '@mui/icons-material/GraphicEq';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';

import { RoomCaptionView } from '#src/features/cross-screen/components/room-caption-view';
import {
  selectFontSizePercent,
  setFontSizePercent,
} from '#src/features/cross-screen/stores/display-settings-slice';
import { useAppDispatch, useAppSelector } from '#src/store/use-redux';

// Joint-fit percents (~S/M/L reading sizes on a 1080×1920 pane).
const FONT_PRESETS = [
  { id: 'S', value: 15 },
  { id: 'M', value: 25 },
  { id: 'L', value: 40 },
] as const;

export const RollingTranscription = () => {
  const dispatch = useAppDispatch();
  const fontSizePercent = useAppSelector(selectFontSizePercent);

  const presetValue = useMemo(
    () =>
      FONT_PRESETS.reduce((best, preset) =>
        Math.abs(preset.value - fontSizePercent) <
        Math.abs(best.value - fontSizePercent)
          ? preset
          : best,
      ).value,
    [fontSizePercent],
  );

  return (
    <Box sx={{ height: '100%', width: '100%', position: 'relative' }}>
      <Stack
        direction="row"
        spacing={0.75}
        sx={{
          alignItems: 'center',
          position: 'absolute',
          top: 8,
          left: 12,
          zIndex: 1,
          px: 1,
          py: 0.25,
          borderRadius: 999,
          bgcolor: 'rgba(244, 67, 54, 0.15)',
          border: '1px solid rgba(244, 67, 54, 0.45)',
          pointerEvents: 'none',
        }}
      >
        <GraphicEqIcon sx={{ fontSize: 14, color: '#ff8a80' }} />
        <Typography
          variant="caption"
          sx={{ color: '#ff8a80', fontWeight: 700, letterSpacing: 1 }}
        >
          LIVE
        </Typography>
      </Stack>

      <ToggleButtonGroup
        exclusive
        value={presetValue}
        onChange={(_, value) => {
          if (typeof value === 'number') dispatch(setFontSizePercent(value));
        }}
        size="medium"
        sx={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 1,
          bgcolor: 'rgba(0,0,0,0.75)',
          borderRadius: 2,
          border: '2px solid rgba(255,255,255,0.45) !important',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 16px rgba(0,0,0,0.55)',
          '& .MuiToggleButton-root': {
            minWidth: 52,
            minHeight: 48,
            px: 1.75,
            py: 1,
            fontSize: '1.05rem',
            fontWeight: 800,
            color: 'rgba(255,255,255,0.95)',
            border: '1px solid rgba(255,255,255,0.35) !important',
            '&.Mui-selected': {
              bgcolor: 'primary.main',
              color: '#fff',
              borderColor: 'primary.main !important',
              '&:hover': { bgcolor: 'primary.dark' },
            },
            '&:hover': {
              bgcolor: 'rgba(255,255,255,0.14)',
            },
          },
        }}
      >
        {FONT_PRESETS.map((p) => (
          <ToggleButton
            key={p.id}
            value={p.value}
            aria-label={`${p.id} text size`}
          >
            {p.id}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <RoomCaptionView surface="wall-panel" />
    </Box>
  );
};
