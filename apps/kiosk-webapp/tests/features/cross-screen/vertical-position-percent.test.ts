import { describe, expect, it } from 'vitest';

import {
  VERTICAL_POSITION_PERCENT_BOUNDS,
  clampVerticalPositionPercent,
  maxVerticalTravelPx,
  verticalPositionPercentFromPx,
  verticalPositionPxFromPercent,
} from '#src/features/cross-screen/vertical-position-percent';

describe('vertical position percent', () => {
  it('maps 0 and 100 onto the travel range under the caption box', () => {
    const height = 800;
    const lineHeight = 48;
    expect(verticalPositionPxFromPercent(0, height, lineHeight)).toBe(0);
    expect(verticalPositionPxFromPercent(100, height, lineHeight)).toBe(
      height - lineHeight,
    );
  });

  it('shrinks travel when more lines fit in the window', () => {
    expect(maxVerticalTravelPx(800, 40, 1)).toBe(760);
    expect(maxVerticalTravelPx(800, 40, 8)).toBe(480);
    expect(verticalPositionPxFromPercent(100, 800, 40, 8)).toBe(480);
  });

  it('reduces the pixel offset when the window shrinks at the same percent', () => {
    const lineHeight = 40;
    const lines = 5;
    const large = verticalPositionPxFromPercent(50, 900, lineHeight, lines);
    const small = verticalPositionPxFromPercent(50, 400, lineHeight, lines);
    expect(large).toBeGreaterThan(small);
    expect(small).toBeGreaterThan(0);
  });

  it('scales a mid percent across the travel range', () => {
    // Travel = 800 - 48 = 752; 25% → 188, snapped to step 10 → 190
    expect(verticalPositionPxFromPercent(25, 800, 48)).toBe(190);
  });

  it('round-trips through percent from a pixel offset', () => {
    const height = 1080;
    const lineHeight = 48;
    const percent = verticalPositionPercentFromPx(120, height, lineHeight);
    expect(percent).toBe(Math.round((120 / (height - lineHeight)) * 100));
    const back = verticalPositionPxFromPercent(percent, height, lineHeight);
    // Snap to 10px steps can move by up to half a step.
    expect(Math.abs(back - 120)).toBeLessThanOrEqual(10);
  });

  it('uses zero when the container cannot travel', () => {
    expect(verticalPositionPxFromPercent(50, 40, 48)).toBe(0);
    expect(verticalPositionPercentFromPx(120, 40, 48)).toBe(0);
  });

  it('clamps the slider range', () => {
    expect(clampVerticalPositionPercent(-1)).toBe(0);
    expect(clampVerticalPositionPercent(101)).toBe(100);
    expect(clampVerticalPositionPercent(12.4)).toBe(12);
    expect(VERTICAL_POSITION_PERCENT_BOUNDS.default).toBe(12);
  });
});
