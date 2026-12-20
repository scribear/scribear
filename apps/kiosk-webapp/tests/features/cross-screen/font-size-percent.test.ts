import { describe, expect, it } from 'vitest';

import {
  FONT_SIZE_PERCENT_BOUNDS,
  MAX_UNBROKEN_WORD_CHARS,
  REFERENCE_DISPLAY_HEIGHT_PX,
  REFERENCE_DISPLAY_WIDTH_PX,
  REFERENCE_LINE_HEIGHT_MULTIPLIER,
  WIDE_CHAR_WIDTH_EM,
  clampFontSizePercent,
  fontSizePercentFromLegacyPx,
  fontSizePxForDisplay,
  maxFontPxFromWidth,
  migrateFontSizePercentFromGlyphScale,
  migrateFontSizePercentFromHeightScale,
} from '#src/features/cross-screen/font-size-percent';

describe('font size percent', () => {
  it('turns a percent into pixels from the largest font that still fits with line-height', () => {
    // Without a measured width, only heightFit applies.
    expect(
      fontSizePxForDisplay(4, 1080, REFERENCE_LINE_HEIGHT_MULTIPLIER),
    ).toBe(29);
    expect(
      fontSizePxForDisplay(4, 2160, REFERENCE_LINE_HEIGHT_MULTIPLIER),
    ).toBe(58);
    expect(fontSizePxForDisplay(5, 800, REFERENCE_LINE_HEIGHT_MULTIPLIER)).toBe(
      27,
    );
  });

  it('uses the reference height before the caption area has been measured', () => {
    const maxFont =
      REFERENCE_DISPLAY_HEIGHT_PX / REFERENCE_LINE_HEIGHT_MULTIPLIER;
    expect(fontSizePxForDisplay(4, 0, REFERENCE_LINE_HEIGHT_MULTIPLIER)).toBe(
      Math.round((4 / 100) * maxFont),
    );
  });

  it('converts a legacy pixel size into a percent of the joint-fit ceiling', () => {
    // 32 / min(1080/1.5, floor(1920/11.2)) * 100 = 32/171*100 ≈ 19
    expect(fontSizePercentFromLegacyPx(32)).toBe(
      FONT_SIZE_PERCENT_BOUNDS.default,
    );
    expect(fontSizePercentFromLegacyPx(undefined)).toBe(
      FONT_SIZE_PERCENT_BOUNDS.default,
    );
  });

  it('clamps and snaps the slider step', () => {
    expect(clampFontSizePercent(-1)).toBe(0);
    expect(clampFontSizePercent(0)).toBe(0);
    expect(clampFontSizePercent(100)).toBe(100);
    expect(clampFontSizePercent(101)).toBe(100);
    expect(clampFontSizePercent(3.2)).toBe(3);
    expect(clampFontSizePercent(3.6)).toBe(4);
  });

  it('maps 100 percent to a font whose line box fills the caption height', () => {
    const height = 800;
    const font = fontSizePxForDisplay(
      100,
      height,
      REFERENCE_LINE_HEIGHT_MULTIPLIER,
    );
    expect(font).toBe(Math.round(height / REFERENCE_LINE_HEIGHT_MULTIPLIER));
    expect(Math.round(font * REFERENCE_LINE_HEIGHT_MULTIPLIER)).toBe(height);
    expect(
      fontSizePxForDisplay(0, 1080, REFERENCE_LINE_HEIGHT_MULTIPLIER),
    ).toBe(0);
  });

  it('migrates old glyph-of-height percents onto the line-fit scale', () => {
    expect(migrateFontSizePercentFromGlyphScale(3)).toBe(5);
    expect(migrateFontSizePercentFromGlyphScale(4)).toBe(6);
    expect(migrateFontSizePercentFromGlyphScale(6)).toBe(9);
    expect(migrateFontSizePercentFromGlyphScale(100)).toBe(100);
  });

  it('migrates height-only percents onto the joint-fit scale', () => {
    // heightFit 720 / widthFit 171 ≈ 4.21× — old default 4 → ~17.
    expect(migrateFontSizePercentFromHeightScale(4)).toBe(17);
    expect(migrateFontSizePercentFromHeightScale(5)).toBe(21);
    expect(migrateFontSizePercentFromHeightScale(100)).toBe(100);
  });

  it('scales percent against the joint ceiling so the slider keeps growing', () => {
    const narrowWidth = 200;
    const widthCeil = maxFontPxFromWidth(narrowWidth);
    expect(widthCeil).toBe(
      Math.floor(narrowWidth / (MAX_UNBROKEN_WORD_CHARS * WIDE_CHAR_WIDTH_EM)),
    );

    // Tall pane: height alone would allow a huge font; width must win at 100%.
    expect(
      fontSizePxForDisplay(
        100,
        1080,
        REFERENCE_LINE_HEIGHT_MULTIPLIER,
        narrowWidth,
      ),
    ).toBe(widthCeil);

    // Mid percents stay proportional — no dead zone from a post-hoc clamp.
    expect(
      fontSizePxForDisplay(
        50,
        1080,
        REFERENCE_LINE_HEIGHT_MULTIPLIER,
        narrowWidth,
      ),
    ).toBe(Math.round(0.5 * widthCeil));
    expect(
      fontSizePxForDisplay(
        FONT_SIZE_PERCENT_BOUNDS.default,
        REFERENCE_DISPLAY_HEIGHT_PX,
        REFERENCE_LINE_HEIGHT_MULTIPLIER,
        REFERENCE_DISPLAY_WIDTH_PX,
      ),
    ).toBe(
      Math.round(
        (FONT_SIZE_PERCENT_BOUNDS.default / 100) *
          maxFontPxFromWidth(REFERENCE_DISPLAY_WIDTH_PX),
      ),
    );
  });

  it('ignores width until the caption area has been measured', () => {
    expect(
      fontSizePxForDisplay(100, 800, REFERENCE_LINE_HEIGHT_MULTIPLIER, 0),
    ).toBe(Math.round(800 / REFERENCE_LINE_HEIGHT_MULTIPLIER));
  });
});
