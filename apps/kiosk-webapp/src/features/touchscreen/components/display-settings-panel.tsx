import { useCallback, useLayoutEffect } from 'react';

import Box from '@mui/material/Box';
import FormControlLabel from '@mui/material/FormControlLabel';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';

import {
  disableTranslation,
  enableTranslation,
  selectAvailableTranslationLanguages,
  selectIsTranslationEnabled,
  selectIsTranslationSupported,
  selectTargetLanguage,
  setTargetLanguage,
} from '@scribear/live-translation-store';
import { LiveTranslationMenu } from '@scribear/live-translation-ui';
import {
  selectAccentColor,
  selectBackgroundColor,
  selectTranscriptionColor,
  setAccentColor,
  setBackgroundColor,
  setTheme,
  setTranscriptionColor,
} from '@scribear/theme-customization-store';
import { ThemeCustomizationMenu } from '@scribear/theme-customization-ui';
import {
  TRANSCRIPTION_DISPLAY_CONFG,
  clampFloorStepBounds,
  deriveDisplayPreferences,
  resetTranscriptionDisplayPreferences,
  selectFontSizePx,
  selectLineHeightMultipler,
  selectTargetDisplayLines,
  selectWordSpacingEm,
  setFontSizePx,
  setLineHeightMultipler,
  setTargetDisplayLines,
  setTargetVerticalPositionPx,
  setWordSpacingEm,
} from '@scribear/transcription-display-store';
import {
  TranscriptionDisplayPreferencesMenu,
  useTranscriptionDisplayHeight,
} from '@scribear/transcription-display-ui';

import {
  FONT_SIZE_PERCENT_BOUNDS,
  REFERENCE_DISPLAY_HEIGHT_PX,
  REFERENCE_DISPLAY_WIDTH_PX,
  fontSizePxForDisplay,
} from '#src/features/cross-screen/font-size-percent';
import {
  selectRemoteCaptionHeightPx,
  selectRemoteCaptionWidthPx,
} from '#src/features/cross-screen/stores/display-metrics-slice';
import {
  selectFontSizePercent,
  selectShowJoinCode,
  selectVerticalPositionPercent,
  setFontSizePercent,
  setShowJoinCode,
  setVerticalPositionPercent,
} from '#src/features/cross-screen/stores/display-settings-slice';
import {
  VERTICAL_POSITION_PERCENT_BOUNDS,
  verticalPositionPxFromPercent,
} from '#src/features/cross-screen/vertical-position-percent';
import { useAppDispatch, useAppSelector } from '#src/store/use-redux';

/**
 * Feeds the connected display's caption size into the shared height context
 * so line-count sliders match that screen. Until a display tab reports in, the
 * sliders assume a 1080×1920 caption area.
 */
const DisplayHeightBridge = () => {
  const remoteCaptionHeightPx = useAppSelector(selectRemoteCaptionHeightPx);
  const remoteCaptionWidthPx = useAppSelector(selectRemoteCaptionWidthPx);
  const { setContainerHeightPx, setContainerWidthPx } =
    useTranscriptionDisplayHeight();
  const heightPx = remoteCaptionHeightPx ?? REFERENCE_DISPLAY_HEIGHT_PX;
  const widthPx = remoteCaptionWidthPx ?? REFERENCE_DISPLAY_WIDTH_PX;

  useLayoutEffect(() => {
    setContainerHeightPx(heightPx);
    setContainerWidthPx(widthPx);
  }, [heightPx, widthPx, setContainerHeightPx, setContainerWidthPx]);

  return null;
};

const percentSliderSx = {
  py: 1,
  mx: 1,
  '& .MuiSlider-thumb': { width: 32, height: 32 },
  '& .MuiSlider-rail, & .MuiSlider-track': { height: 10 },
} as const;

const percentEndLabelSx = {
  minWidth: 48,
  textAlign: 'center',
  color: 'text.secondary',
} as const;

export const DisplaySettingsPanel = () => {
  const dispatch = useAppDispatch();

  const fontSizePercent = useAppSelector(selectFontSizePercent);
  const verticalPositionPercent = useAppSelector(selectVerticalPositionPercent);
  const showJoinCode = useAppSelector(selectShowJoinCode);

  const backgroundColor = useAppSelector(selectBackgroundColor);
  const accentColor = useAppSelector(selectAccentColor);
  const transcriptionColor = useAppSelector(selectTranscriptionColor);

  const fontSizePx = useAppSelector(selectFontSizePx);
  const lineHeightMultipler = useAppSelector(selectLineHeightMultipler);
  const wordSpacingEm = useAppSelector(selectWordSpacingEm);
  const targetDisplayLines = useAppSelector(selectTargetDisplayLines);

  const isTranslationSupported = useAppSelector(selectIsTranslationSupported);
  const isTranslationEnabled = useAppSelector(selectIsTranslationEnabled);
  const preferredTargetLanguage = useAppSelector(selectTargetLanguage);
  const availableLanguages = useAppSelector(
    selectAvailableTranslationLanguages,
  );

  const remoteCaptionWidthPx = useAppSelector(selectRemoteCaptionWidthPx);

  const layoutForHeight = useCallback(
    (containerHeightPx: number) => {
      const roomFontSizePx = fontSizePxForDisplay(
        fontSizePercent,
        containerHeightPx,
        lineHeightMultipler,
        remoteCaptionWidthPx ?? REFERENCE_DISPLAY_WIDTH_PX,
      );
      const lineHeightPx = Math.round(roomFontSizePx * lineHeightMultipler);
      const targetVerticalPositionPx = verticalPositionPxFromPercent(
        verticalPositionPercent,
        containerHeightPx,
        lineHeightPx,
        targetDisplayLines,
      );
      return {
        lineHeightPx,
        targetVerticalPositionPx,
        bounded: deriveDisplayPreferences(
          lineHeightPx,
          targetVerticalPositionPx,
          targetDisplayLines,
          containerHeightPx,
        ),
      };
    },
    [
      fontSizePercent,
      lineHeightMultipler,
      remoteCaptionWidthPx,
      targetDisplayLines,
      verticalPositionPercent,
    ],
  );

  const getBoundedDisplayPreferences = useCallback(
    (containerHeightPx: number) => layoutForHeight(containerHeightPx).bounded,
    [layoutForHeight],
  );

  const getNumDisplayLinesBounds = useCallback(
    (containerHeightPx: number) => {
      const { lineHeightPx, targetVerticalPositionPx } =
        layoutForHeight(containerHeightPx);
      return {
        minNumDisplayLines: TRANSCRIPTION_DISPLAY_CONFG.displayLines.min,
        maxNumDisplayLines: clampFloorStepBounds(
          (containerHeightPx - targetVerticalPositionPx) / lineHeightPx,
          TRANSCRIPTION_DISPLAY_CONFG.displayLines,
        ),
      };
    },
    [layoutForHeight],
  );

  // Unused by the room menu (vertical control is hidden) but required by the
  // shared preferences menu props.
  const getVerticalPositionBoundsPx = useCallback(
    (containerHeightPx: number) => {
      const { lineHeightPx } = layoutForHeight(containerHeightPx);
      return {
        minVerticalPositionPx:
          TRANSCRIPTION_DISPLAY_CONFG.verticalPositionPx.min,
        maxVerticalPositionPx: clampFloorStepBounds(
          containerHeightPx - lineHeightPx,
          TRANSCRIPTION_DISPLAY_CONFG.verticalPositionPx,
        ),
      };
    },
    [layoutForHeight],
  );

  return (
    <Stack spacing={2}>
      <DisplayHeightBridge />
      <Stack spacing={1}>
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          <Typography variant="h5" component="p">
            Font size
          </Typography>
          <Typography variant="h5" component="p">
            {fontSizePercent}%
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography sx={percentEndLabelSx}>
            {FONT_SIZE_PERCENT_BOUNDS.min}%
          </Typography>
          <Slider
            aria-label="Font size"
            getAriaValueText={(value) =>
              `${String(value)} percent of display height`
            }
            value={fontSizePercent}
            min={FONT_SIZE_PERCENT_BOUNDS.min}
            max={FONT_SIZE_PERCENT_BOUNDS.max}
            step={FONT_SIZE_PERCENT_BOUNDS.step}
            onChange={(_, value) => {
              if (typeof value === 'number') {
                dispatch(setFontSizePercent(value));
              }
            }}
            sx={percentSliderSx}
          />
          <Typography sx={percentEndLabelSx}>
            {FONT_SIZE_PERCENT_BOUNDS.max}%
          </Typography>
        </Stack>
      </Stack>

      <Stack spacing={1}>
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          <Typography variant="h5" component="p">
            Vertical position
          </Typography>
          <Typography variant="h5" component="p">
            {verticalPositionPercent}%
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography sx={percentEndLabelSx}>
            {VERTICAL_POSITION_PERCENT_BOUNDS.min}%
          </Typography>
          <Slider
            aria-label="Vertical position"
            getAriaValueText={(value) =>
              `${String(value)} percent of the display height`
            }
            value={verticalPositionPercent}
            min={VERTICAL_POSITION_PERCENT_BOUNDS.min}
            max={VERTICAL_POSITION_PERCENT_BOUNDS.max}
            step={VERTICAL_POSITION_PERCENT_BOUNDS.step}
            onChange={(_, value) => {
              if (typeof value === 'number') {
                dispatch(setVerticalPositionPercent(value));
              }
            }}
            sx={percentSliderSx}
          />
          <Typography sx={percentEndLabelSx}>
            {VERTICAL_POSITION_PERCENT_BOUNDS.max}%
          </Typography>
        </Stack>
      </Stack>

      <FormControlLabel
        control={
          <Switch
            checked={showJoinCode}
            onChange={(event) =>
              dispatch(setShowJoinCode(event.target.checked))
            }
          />
        }
        label="Show join code on display"
      />

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr 1fr' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <ThemeCustomizationMenu
          collapsible={false}
          backgroundColor={backgroundColor}
          accentColor={accentColor}
          transcriptionColor={transcriptionColor}
          setBackgroundColor={(value) => dispatch(setBackgroundColor(value))}
          setAccentColor={(value) => dispatch(setAccentColor(value))}
          setTranscriptionColor={(value) =>
            dispatch(setTranscriptionColor(value))
          }
          applyPresetTheme={(theme) => dispatch(setTheme(theme))}
        />
        <TranscriptionDisplayPreferencesMenu
          collapsible={false}
          hideFontSizeControl
          hideVerticalPositionControl
          fontSizePx={fontSizePx}
          lineHeightMultipler={lineHeightMultipler}
          wordSpacingEm={wordSpacingEm}
          setFontSizePx={(value) => dispatch(setFontSizePx(value))}
          setLineHeightMultipler={(value) =>
            dispatch(setLineHeightMultipler(value))
          }
          setWordSpacingEm={(value) => dispatch(setWordSpacingEm(value))}
          setTargetVerticalPositionPx={(value) =>
            dispatch(setTargetVerticalPositionPx(value))
          }
          setTargetDisplayLines={(value) =>
            dispatch(setTargetDisplayLines(value))
          }
          resetPreferences={() => {
            dispatch(resetTranscriptionDisplayPreferences());
            dispatch(setFontSizePercent(FONT_SIZE_PERCENT_BOUNDS.default));
            dispatch(
              setVerticalPositionPercent(
                VERTICAL_POSITION_PERCENT_BOUNDS.default,
              ),
            );
          }}
          getBoundedDisplayPreferences={getBoundedDisplayPreferences}
          getVerticalPositionBoundsPx={getVerticalPositionBoundsPx}
          getNumDisplayLinesBounds={getNumDisplayLinesBounds}
        />
        <LiveTranslationMenu
          collapsible={false}
          isSupported={isTranslationSupported}
          isEnabled={isTranslationEnabled}
          targetLanguage={preferredTargetLanguage}
          languages={availableLanguages}
          onEnable={(language) => dispatch(enableTranslation(language))}
          onDisable={() => dispatch(disableTranslation())}
          onChangeLanguage={(language) => dispatch(setTargetLanguage(language))}
        />
      </Box>
    </Stack>
  );
};
