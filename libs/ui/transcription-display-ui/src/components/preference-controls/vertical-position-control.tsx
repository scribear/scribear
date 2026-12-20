import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { useDebouncedValue } from '@scribear/core-ui';
import { TRANSCRIPTION_DISPLAY_CONFG } from '@scribear/transcription-display-store';

import { useTranscriptionDisplayHeight } from '#src/contexts/transcription-display-height-context.js';

/**
 * Min/max pixel bounds for the transcription vertical position, derived from container height.
 */
interface VerticalPositionBoundsPx {
  minVerticalPositionPx: number;
  maxVerticalPositionPx: number;
}

/**
 * Bounded display preferences resolved against the current container height.
 */
interface BoundedDisplayPreferences {
  verticalPositionPx: number;
  numDisplayLines: number;
}

/**
 * Props for {@link VerticalPositionControl}.
 */
interface VerticalPositionControlProps {
  // Returns the min/max vertical position in pixels given the current container height.
  getVerticalPositionBoundsPx: (
    containerHeightPx: number,
  ) => VerticalPositionBoundsPx;
  // Returns the current display preferences (vertical position and line count) clamped to the container height.
  getBoundedDisplayPreferences: (
    containerHeightPx: number,
  ) => BoundedDisplayPreferences;
  // Callback to update the target vertical position. Receives the new pixel value (debounced).
  setTargetVerticalPositionPx: (value: number) => void;
  // Room settings show the offset as a percent of the caption height.
  displayAsPercent?: boolean;
}

/**
 * Slider for adjusting the vertical position of the transcription text within the container.
 * Disabled when the container is too small to allow positioning.
 */
/** Maps a pixel offset onto 0–100 across the range the captions can actually move. */
const pxToTravelPercent = (
  px: number,
  minPx: number,
  maxPx: number,
): number => {
  const span = maxPx - minPx;
  if (span <= 0) return 0;
  return Math.round(((px - minPx) / span) * 100);
};

const travelPercentToPx = (
  percent: number,
  minPx: number,
  maxPx: number,
): number => minPx + (percent / 100) * (maxPx - minPx);

export const VerticalPositionControl = ({
  getVerticalPositionBoundsPx,
  getBoundedDisplayPreferences,
  setTargetVerticalPositionPx,
  displayAsPercent = false,
}: VerticalPositionControlProps) => {
  const { containerHeightPx } = useTranscriptionDisplayHeight();

  const { minVerticalPositionPx, maxVerticalPositionPx } =
    getVerticalPositionBoundsPx(containerHeightPx);
  const { verticalPositionPx } =
    getBoundedDisplayPreferences(containerHeightPx);

  const isDisabled = minVerticalPositionPx === maxVerticalPositionPx;

  const sliderMin = displayAsPercent ? 0 : minVerticalPositionPx;
  const sliderMax = displayAsPercent ? 100 : maxVerticalPositionPx;
  const sliderValue = displayAsPercent
    ? pxToTravelPercent(
        verticalPositionPx,
        minVerticalPositionPx,
        maxVerticalPositionPx,
      )
    : verticalPositionPx;

  const commitValue = (next: number) => {
    setTargetVerticalPositionPx(
      displayAsPercent
        ? travelPercentToPx(next, minVerticalPositionPx, maxVerticalPositionPx)
        : next,
    );
  };

  const [value, handleChange] = useDebouncedValue(sliderValue, commitValue);

  const handleSliderChange = (_: Event, next: number) => {
    handleChange(next);
  };

  const formatValue = (next: number) =>
    displayAsPercent
      ? `${next.toString()} percent of the display height`
      : `${next.toString()} pixels from top`;

  return (
    <>
      <Typography>Vertical Position</Typography>
      <Stack
        direction="row"
        spacing={2}
        sx={{
          alignItems: 'center',
        }}
      >
        <Typography sx={{ minWidth: 75, textAlign: 'left' }}>
          {displayAsPercent
            ? `${sliderMin.toString()}%`
            : `${sliderMin.toString()} px`}
        </Typography>
        <Slider
          aria-label="Vertical position control"
          getAriaValueText={formatValue}
          valueLabelFormat={(next) =>
            displayAsPercent ? `${next.toString()}%` : `${next.toString()} px`
          }
          valueLabelDisplay="auto"
          min={sliderMin}
          max={sliderMax}
          step={
            displayAsPercent
              ? 1
              : TRANSCRIPTION_DISPLAY_CONFG.verticalPositionPx.step
          }
          disabled={isDisabled}
          value={value}
          onChange={handleSliderChange}
        />
        <Typography sx={{ minWidth: 75, textAlign: 'right' }}>
          {displayAsPercent
            ? `${sliderMax.toString()}%`
            : `${sliderMax.toString()} px`}
        </Typography>
      </Stack>
      <Typography
        sx={{
          // warning.dark (not warning.main) to clear 4.5:1 on the light surface. SC 1.4.3
          color: 'warning.dark',
          display: isDisabled ? 'block' : 'none',
          textAlign: 'center',
        }}
      >
        Not enough space to adjust vertical position. Try decreasing font size
        or line height.
      </Typography>
    </>
  );
};
