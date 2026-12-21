/**
 * Caption font size is a percent of twice the largest glyph that still fits
 * inside the caption area: `2 * min(heightFit, widthFit)`.
 *
 * - `heightFit` — glyph whose line box fills the caption height
 * - `widthFit` — glyph that still fits a long unbreakable word across the width
 *
 * At 50% the painted size is that joint ceiling (the previous 100%). At 100%
 * the painted size is twice that ceiling.
 */

export const FONT_SIZE_PERCENT_BOUNDS = {
  min: 0,
  max: 100,
  step: 1,
  // ~32px on the reference 1080×1920 pane once widthFit wins (~171px fit).
  default: 9,
} as const;

/**
 * 100% paints this many times the joint-fit ceiling, so the previous 100%
 * lands at 50% on the slider.
 */
export const FONT_SIZE_PERCENT_SCALE = 2;

/**
 * Height used to convert a legacy pixel font size into a percent, and as the
 * layout-slider stand-in until a display tab reports its real caption height.
 */
export const REFERENCE_DISPLAY_HEIGHT_PX = 1080;

/**
 * Width stand-in for settings before a display tab reports its caption width.
 * 16:9 of {@link REFERENCE_DISPLAY_HEIGHT_PX}.
 */
export const REFERENCE_DISPLAY_WIDTH_PX = 1920;

/**
 * Line-height multiplier assumed when migrating old glyph-of-height percents
 * and when a caller has not yet supplied the live preference.
 * Matches `transcriptionDisplayPreferences.lineHeightMultipler` initial value.
 */
export const REFERENCE_LINE_HEIGHT_MULTIPLIER = 1.5;

/**
 * Longest unbreakable word (in characters) the room font ceiling guarantees
 * will fit on one line without horizontal clipping.
 */
export const MAX_UNBROKEN_WORD_CHARS = 16;

/**
 * Approximate advance width of a wide Latin glyph as a fraction of `font-size`
 * (em). Slightly above average sans metrics so the ceiling stays conservative.
 */
export const WIDE_CHAR_WIDTH_EM = 0.7;

/**
 * Snaps a percent onto the slider step and clamps it to the allowed range.
 */
export const clampFontSizePercent = (value: number): number => {
  const { min, max, step } = FONT_SIZE_PERCENT_BOUNDS;
  const snapped = Math.round(value / step) * step;
  const rounded = Math.round(snapped * 10) / 10;
  return Math.min(max, Math.max(min, rounded));
};

const maxFontPxFromHeight = (
  displayHeightPx: number,
  lineHeightMultiplier: number,
): number => {
  const height =
    displayHeightPx > 0 ? displayHeightPx : REFERENCE_DISPLAY_HEIGHT_PX;
  const multiplier =
    lineHeightMultiplier > 0
      ? lineHeightMultiplier
      : REFERENCE_LINE_HEIGHT_MULTIPLIER;
  return height / multiplier;
};

/**
 * Largest font whose {@link MAX_UNBROKEN_WORD_CHARS}-long word still fits in
 * `displayWidthPx`. Returns infinity when width is not measured yet so only
 * the height ceiling applies.
 */
export const maxFontPxFromWidth = (displayWidthPx: number): number => {
  if (!(displayWidthPx > 0)) {
    return Number.POSITIVE_INFINITY;
  }
  // Floor so rounding the percent later cannot push a long word past the edge.
  return Math.floor(
    displayWidthPx / (MAX_UNBROKEN_WORD_CHARS * WIDE_CHAR_WIDTH_EM),
  );
};

const maxFontPxForDisplay = (
  displayHeightPx: number,
  lineHeightMultiplier: number,
  displayWidthPx: number,
): number =>
  Math.min(
    maxFontPxFromHeight(displayHeightPx, lineHeightMultiplier),
    maxFontPxFromWidth(displayWidthPx),
  );

/**
 * Converts a pixel font size saved by an older build into a percent of twice
 * the joint-fit ceiling on the reference 1080×1920 pane.
 */
export const fontSizePercentFromLegacyPx = (
  fontSizePx: number | undefined,
): number => {
  if (fontSizePx === undefined || !Number.isFinite(fontSizePx)) {
    return FONT_SIZE_PERCENT_BOUNDS.default;
  }
  const maxFont = maxFontPxForDisplay(
    REFERENCE_DISPLAY_HEIGHT_PX,
    REFERENCE_LINE_HEIGHT_MULTIPLIER,
    REFERENCE_DISPLAY_WIDTH_PX,
  );
  return clampFontSizePercent(
    (fontSizePx / (FONT_SIZE_PERCENT_SCALE * maxFont)) * 100,
  );
};

/**
 * Old room builds stored percent-of-caption-height for the glyph itself.
 * Multiply by the line-height factor so the painted size stays about the same
 * under the line-fit height scale (pre–width-ceiling).
 */
export const migrateFontSizePercentFromGlyphScale = (
  glyphPercent: number,
  lineHeightMultiplier = REFERENCE_LINE_HEIGHT_MULTIPLIER,
): number => clampFontSizePercent(glyphPercent * lineHeightMultiplier);

/**
 * v2 stored percent of heightFit alone. Remap onto the joint
 * `min(heightFit, widthFit)` scale so the painted size on the reference pane
 * stays about the same once widthFit is included in the denominator.
 */
export const migrateFontSizePercentFromHeightScale = (
  heightScalePercent: number,
): number => {
  const heightFit = maxFontPxFromHeight(
    REFERENCE_DISPLAY_HEIGHT_PX,
    REFERENCE_LINE_HEIGHT_MULTIPLIER,
  );
  const jointFit = maxFontPxForDisplay(
    REFERENCE_DISPLAY_HEIGHT_PX,
    REFERENCE_LINE_HEIGHT_MULTIPLIER,
    REFERENCE_DISPLAY_WIDTH_PX,
  );
  return clampFontSizePercent(heightScalePercent * (heightFit / jointFit));
};

/**
 * v3 stored percent of the joint-fit ceiling, where 100% was the largest
 * glyph that still fit. Halve so that size is 50% on the doubled scale.
 */
export const migrateFontSizePercentFromJointFitScale = (
  jointFitPercent: number,
): number => clampFontSizePercent(jointFitPercent / FONT_SIZE_PERCENT_SCALE);

/**
 * Pixel font size for a caption area of `displayHeightPx` × `displayWidthPx`.
 * Height falls back to {@link REFERENCE_DISPLAY_HEIGHT_PX} before measure.
 * Width is optional: when missing or zero, only the height ceiling applies.
 * 50% paints the joint-fit ceiling; 100% paints twice that size.
 */
export const fontSizePxForDisplay = (
  fontSizePercent: number,
  displayHeightPx: number,
  lineHeightMultiplier = REFERENCE_LINE_HEIGHT_MULTIPLIER,
  displayWidthPx = 0,
): number => {
  const maxFont = maxFontPxForDisplay(
    displayHeightPx,
    lineHeightMultiplier,
    displayWidthPx,
  );
  return Math.max(
    0,
    Math.round((fontSizePercent / 100) * FONT_SIZE_PERCENT_SCALE * maxFont),
  );
};
