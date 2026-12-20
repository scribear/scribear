import { TRANSCRIPTION_DISPLAY_CONFG } from '@scribear/transcription-display-store';

/**
 * Vertical caption offset is a percent of the free travel under the caption
 * block at the current window size: 0% pins the block to the top, 100% pushes
 * it as far down as the fitted line count still allows.
 *
 * Travel uses however many of the target lines actually fit in `containerHeightPx`,
 * so the same percent stays proportional when the window or font size changes.
 */

export const VERTICAL_POSITION_PERCENT_BOUNDS = {
  min: 0,
  max: 100,
  step: 1,
  // ≈120px of travel on a 1080p area with a ~48px line (old room default).
  default: 12,
} as const;

export const clampVerticalPositionPercent = (value: number): number => {
  const { min, max, step } = VERTICAL_POSITION_PERCENT_BOUNDS;
  const snapped = Math.round(value / step) * step;
  return Math.min(max, Math.max(min, snapped));
};

/**
 * How far the caption block can move down for this height, line height, and
 * preferred line count.
 */
export const maxVerticalTravelPx = (
  containerHeightPx: number,
  lineHeightPx: number,
  targetDisplayLines = 1,
): number => {
  if (!(containerHeightPx > 0) || !(lineHeightPx > 0)) {
    return 0;
  }
  const maxLines = Math.max(1, Math.floor(containerHeightPx / lineHeightPx));
  const lines = Math.min(Math.max(1, Math.floor(targetDisplayLines)), maxLines);
  return Math.max(0, containerHeightPx - lines * lineHeightPx);
};

const snapVerticalPx = (px: number): number => {
  const { step, min } = TRANSCRIPTION_DISPLAY_CONFG.verticalPositionPx;
  return Math.max(min, Math.round(px / step) * step);
};

/**
 * Pixel margin-top for a travel percent on a caption area of `containerHeightPx`.
 */
export const verticalPositionPxFromPercent = (
  percent: number,
  containerHeightPx: number,
  lineHeightPx: number,
  targetDisplayLines = 1,
): number => {
  const travel = maxVerticalTravelPx(
    containerHeightPx,
    lineHeightPx,
    targetDisplayLines,
  );
  if (travel <= 0) {
    return 0;
  }
  const clamped = clampVerticalPositionPercent(percent);
  // 100% means flush with the bottom of the travel range; snapping would
  // leave a few unused pixels (e.g. 752 → 750).
  if (clamped >= VERTICAL_POSITION_PERCENT_BOUNDS.max) {
    return travel;
  }
  return Math.min(travel, snapVerticalPx((clamped / 100) * travel));
};

/**
 * Converts a legacy absolute pixel offset into a travel percent.
 */
export const verticalPositionPercentFromPx = (
  verticalPositionPx: number,
  containerHeightPx: number,
  lineHeightPx: number,
  targetDisplayLines = 1,
): number => {
  const travel = maxVerticalTravelPx(
    containerHeightPx,
    lineHeightPx,
    targetDisplayLines,
  );
  if (travel <= 0) {
    return 0;
  }
  if (!Number.isFinite(verticalPositionPx)) {
    return VERTICAL_POSITION_PERCENT_BOUNDS.default;
  }
  return clampVerticalPositionPercent((verticalPositionPx / travel) * 100);
};
