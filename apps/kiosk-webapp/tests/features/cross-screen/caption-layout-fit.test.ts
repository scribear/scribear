import { describe, expect, it } from 'vitest';

import { deriveDisplayPreferences } from '@scribear/transcription-display-store';

import {
  REFERENCE_LINE_HEIGHT_MULTIPLIER,
  fontSizePxForDisplay,
} from '#src/features/cross-screen/font-size-percent';
import { verticalPositionPxFromPercent } from '#src/features/cross-screen/vertical-position-percent';

/**
 * Room caption layout: font % and vertical % must keep the scroll box inside
 * the measured caption height (the bug that clipped descenders at 100%).
 */
describe('caption layout fit', () => {
  it.each([320, 480, 800, 1080])(
    'keeps a 100%% font and 0%% vertical position inside a %s px caption area',
    (height) => {
      const font = fontSizePxForDisplay(
        100,
        height,
        REFERENCE_LINE_HEIGHT_MULTIPLIER,
      );
      const lineHeight = Math.round(font * REFERENCE_LINE_HEIGHT_MULTIPLIER);
      const targetV = verticalPositionPxFromPercent(0, height, lineHeight);
      const { verticalPositionPx, numDisplayLines } = deriveDisplayPreferences(
        lineHeight,
        targetV,
        8,
        height,
      );
      const boxHeight = numDisplayLines * lineHeight;

      expect(verticalPositionPx + boxHeight).toBeLessThanOrEqual(height);
      expect(boxHeight).toBeGreaterThan(0);
    },
  );

  it('shrinks the top gap with vertical percent when the font grows', () => {
    const height = 600;
    const smallFont = fontSizePxForDisplay(
      10,
      height,
      REFERENCE_LINE_HEIGHT_MULTIPLIER,
    );
    const largeFont = fontSizePxForDisplay(
      50,
      height,
      REFERENCE_LINE_HEIGHT_MULTIPLIER,
    );
    const smallLh = Math.round(smallFont * REFERENCE_LINE_HEIGHT_MULTIPLIER);
    const largeLh = Math.round(largeFont * REFERENCE_LINE_HEIGHT_MULTIPLIER);

    const vSmall = verticalPositionPxFromPercent(12, height, smallLh, 5);
    const vLarge = verticalPositionPxFromPercent(12, height, largeLh, 5);

    // Same travel percent → fewer free pixels as the line box grows.
    expect(vLarge).toBeLessThan(vSmall);
  });

  it('scales font and vertical pixels down when the caption area shrinks', () => {
    const fontPercent = 8;
    const lines = 2;
    const largeH = 900;
    const smallH = 360;

    const largeFont = fontSizePxForDisplay(
      fontPercent,
      largeH,
      REFERENCE_LINE_HEIGHT_MULTIPLIER,
    );
    const smallFont = fontSizePxForDisplay(
      fontPercent,
      smallH,
      REFERENCE_LINE_HEIGHT_MULTIPLIER,
    );
    expect(smallFont).toBeLessThan(largeFont);

    const largeLh = Math.round(largeFont * REFERENCE_LINE_HEIGHT_MULTIPLIER);
    const smallLh = Math.round(smallFont * REFERENCE_LINE_HEIGHT_MULTIPLIER);
    const largeV = verticalPositionPxFromPercent(40, largeH, largeLh, lines);
    const smallV = verticalPositionPxFromPercent(40, smallH, smallLh, lines);
    expect(largeV).toBeGreaterThan(0);
    expect(smallV).toBeGreaterThan(0);
    expect(smallV).toBeLessThan(largeV);
  });
});
