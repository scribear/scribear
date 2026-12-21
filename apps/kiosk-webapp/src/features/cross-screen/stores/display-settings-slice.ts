import { type PayloadAction, createSlice } from '@reduxjs/toolkit';

import { rememberRehydrated } from '@scribear/redux-remember-store';

import {
  FONT_SIZE_PERCENT_BOUNDS,
  clampFontSizePercent,
  fontSizePercentFromLegacyPx,
  migrateFontSizePercentFromGlyphScale,
  migrateFontSizePercentFromHeightScale,
  migrateFontSizePercentFromJointFitScale,
} from '#src/features/cross-screen/font-size-percent';
import {
  VERTICAL_POSITION_PERCENT_BOUNDS,
  clampVerticalPositionPercent,
  verticalPositionPercentFromPx,
} from '#src/features/cross-screen/vertical-position-percent';
import type { RootState } from '#src/store/store';

/** Bumped when percent semantics change so rehydrate can migrate once. */
export const DISPLAY_SETTINGS_LAYOUT_VERSION = 4;

export interface DisplaySettingsState {
  fontSizePercent: number;
  verticalPositionPercent: number;
  showJoinCode: boolean;
  /** Absent on v1 localStorage payloads; set after migrate. */
  layoutVersion: number;
}

const initialState: DisplaySettingsState = {
  fontSizePercent: FONT_SIZE_PERCENT_BOUNDS.default,
  verticalPositionPercent: VERTICAL_POSITION_PERCENT_BOUNDS.default,
  showJoinCode: false,
  layoutVersion: DISPLAY_SETTINGS_LAYOUT_VERSION,
};

export const selectFontSizePercent = (state: RootState) =>
  state.displaySettings.fontSizePercent;
export const selectVerticalPositionPercent = (state: RootState) =>
  state.displaySettings.verticalPositionPercent;
export const selectShowJoinCode = (state: RootState) =>
  state.displaySettings.showJoinCode;

const displaySettingsSlice = createSlice({
  name: 'displaySettings',
  initialState,
  reducers: {
    setFontSizePercent: (state, action: PayloadAction<number>) => {
      state.fontSizePercent = clampFontSizePercent(action.payload);
    },
    setVerticalPositionPercent: (state, action: PayloadAction<number>) => {
      state.verticalPositionPercent = clampVerticalPositionPercent(
        action.payload,
      );
    },
    setShowJoinCode: (state, action: PayloadAction<boolean>) => {
      state.showJoinCode = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(rememberRehydrated.match, (state) => {
      const legacy = state as {
        fontSizePercent?: number;
        fontSize?: number;
        verticalPositionPercent?: number;
        showJoinCode?: boolean;
        layoutVersion?: number;
      };

      const fromVersion = legacy.layoutVersion ?? 1;

      if (typeof legacy.fontSizePercent === 'number') {
        let percent = legacy.fontSizePercent;
        if (fromVersion < 2) {
          // v1: percent of glyph height → line-fit height scale.
          percent = migrateFontSizePercentFromGlyphScale(percent);
        }
        if (fromVersion < 3) {
          // v2: percent of heightFit → joint min(heightFit, widthFit) scale.
          percent = migrateFontSizePercentFromHeightScale(percent);
        }
        if (fromVersion < 4) {
          // v3: 100% was the joint-fit ceiling → 50% on the doubled scale.
          percent = migrateFontSizePercentFromJointFitScale(percent);
        }
        state.fontSizePercent = clampFontSizePercent(percent);
      } else {
        state.fontSizePercent = fontSizePercentFromLegacyPx(legacy.fontSize);
      }
      delete legacy.fontSize;

      if (typeof legacy.verticalPositionPercent === 'number') {
        state.verticalPositionPercent = clampVerticalPositionPercent(
          legacy.verticalPositionPercent,
        );
      } else {
        // Older builds only had absolute px on the shared transcription slice.
        // Approximate from the classic 120px default on a 1080p / 48px line.
        state.verticalPositionPercent = verticalPositionPercentFromPx(
          120,
          1080,
          48,
        );
      }

      state.layoutVersion = DISPLAY_SETTINGS_LAYOUT_VERSION;
    });
  },
});

export const displaySettingsReducer = displaySettingsSlice.reducer;
export const {
  setFontSizePercent,
  setVerticalPositionPercent,
  setShowJoinCode,
} = displaySettingsSlice.actions;
