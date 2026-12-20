import { type PayloadAction, createSlice } from '@reduxjs/toolkit';

import type { CaptionSurface } from '#src/features/cross-screen/caption-height-channel';
import type { RootState } from '#src/store/store';

/**
 * Caption-area size reported by another tab on this device.
 * Not persisted: it describes a window that is open right now.
 */
export interface DisplayMetricsState {
  captionHeightPx: number | null;
  captionWidthPx: number | null;
  surface: CaptionSurface | null;
}

const initialState: DisplayMetricsState = {
  captionHeightPx: null,
  captionWidthPx: null,
  surface: null,
};

export const selectRemoteCaptionHeightPx = (state: RootState) =>
  state.displayMetrics.captionHeightPx;
export const selectRemoteCaptionWidthPx = (state: RootState) =>
  state.displayMetrics.captionWidthPx;

const displayMetricsSlice = createSlice({
  name: 'displayMetrics',
  initialState,
  reducers: {
    setRemoteCaptionHeight: (
      state,
      action: PayloadAction<{
        heightPx: number;
        widthPx?: number;
        surface: CaptionSurface;
      }>,
    ) => {
      if (action.payload.heightPx <= 0) return;
      // The audience display wins over the wall panel when both are reporting.
      if (
        state.surface === 'display' &&
        action.payload.surface === 'wall-panel'
      ) {
        return;
      }
      state.captionHeightPx = action.payload.heightPx;
      state.captionWidthPx =
        typeof action.payload.widthPx === 'number' && action.payload.widthPx > 0
          ? action.payload.widthPx
          : state.captionWidthPx;
      state.surface = action.payload.surface;
    },
  },
});

export const displayMetricsReducer = displayMetricsSlice.reducer;
export const { setRemoteCaptionHeight } = displayMetricsSlice.actions;
