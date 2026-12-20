import { useEffect } from 'react';

import Box from '@mui/material/Box';

import {
  languageDisplayName,
  selectActiveTargetLanguage,
  selectIsTranslationRunning,
  selectTranslatedSegments,
  selectTranslationDownloadProgress,
  selectTranslationErrorMessage,
  selectTranslationStatus,
} from '@scribear/live-translation-store';
import { TranslatedCaptionsPanel } from '@scribear/live-translation-ui';
import {
  selectActiveSection,
  selectCommitedSections,
  selectInProgressTranscriptionText,
} from '@scribear/transcription-content-store';
import {
  deriveDisplayPreferences,
  selectLineHeightMultipler,
  selectTargetDisplayLines,
  selectWordSpacingEm,
} from '@scribear/transcription-display-store';
import {
  TranscriptionDisplayContainer,
  TranscriptionDisplayProvider,
  useTranscriptionDisplayHeight,
} from '@scribear/transcription-display-ui';

import {
  type CaptionSurface,
  publishCaptionHeight,
} from '#src/features/cross-screen/caption-height-channel';
import { fontSizePxForDisplay } from '#src/features/cross-screen/font-size-percent';
import {
  selectFontSizePercent,
  selectVerticalPositionPercent,
} from '#src/features/cross-screen/stores/display-settings-slice';
import { verticalPositionPxFromPercent } from '#src/features/cross-screen/vertical-position-percent';
import { useAppSelector } from '#src/store/use-redux';

/**
 * How long an unattended caption region may sit scrolled back before it
 * returns to following the speaker. Same interval as the kiosk: a room
 * display has nobody who will notice it is stuck.
 */
const IDLE_REENGAGE_MS = 180_000;

const CaptionHeightReporter = ({ surface }: { surface: CaptionSurface }) => {
  const { containerHeightPx, containerWidthPx } =
    useTranscriptionDisplayHeight();

  useEffect(() => {
    publishCaptionHeight(containerHeightPx, surface, containerWidthPx);
  }, [containerHeightPx, containerWidthPx, surface]);

  return null;
};

const CaptionBody = ({ surface }: { surface: CaptionSurface }) => {
  const { containerHeightPx, containerWidthPx } =
    useTranscriptionDisplayHeight();
  const fontSizePercent = useAppSelector(selectFontSizePercent);
  const verticalPositionPercent = useAppSelector(selectVerticalPositionPercent);

  const commitedSections = useAppSelector(selectCommitedSections);
  const activeSection = useAppSelector(selectActiveSection);
  const inProgressTranscriptionText = useAppSelector(
    selectInProgressTranscriptionText,
  );

  const lineHeightMultipler = useAppSelector(selectLineHeightMultipler);
  const wordSpacingEm = useAppSelector(selectWordSpacingEm);
  const targetDisplayLines = useAppSelector(selectTargetDisplayLines);
  const fontSizePx = fontSizePxForDisplay(
    fontSizePercent,
    containerHeightPx,
    lineHeightMultipler,
    containerWidthPx,
  );
  // Never let rounding push the line box past the measured caption height
  // (e.g. 100% on an odd height), or descendants clip under overflow:hidden.
  const lineHeightPx = Math.min(
    containerHeightPx > 0 ? containerHeightPx : Number.POSITIVE_INFINITY,
    Math.round(fontSizePx * lineHeightMultipler),
  );
  const targetVerticalPositionPx = verticalPositionPxFromPercent(
    verticalPositionPercent,
    containerHeightPx,
    lineHeightPx,
    targetDisplayLines,
  );

  const isTranslationRunning = useAppSelector(selectIsTranslationRunning);
  const translatedSegments = useAppSelector(selectTranslatedSegments);
  const translationStatus = useAppSelector(selectTranslationStatus);
  const activeTargetLanguage = useAppSelector(selectActiveTargetLanguage);
  const translationDownloadProgress = useAppSelector(
    selectTranslationDownloadProgress,
  );
  const translationErrorMessage = useAppSelector(selectTranslationErrorMessage);

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CaptionHeightReporter surface={surface} />
      <Box sx={{ flex: '1 1 auto', minHeight: 0 }}>
        <TranscriptionDisplayContainer
          commitedSections={commitedSections}
          activeSection={activeSection}
          inProgressTranscriptionText={inProgressTranscriptionText}
          wordSpacingEm={wordSpacingEm}
          fontSizePx={fontSizePx}
          lineHeightPx={lineHeightPx}
          getBoundedDisplayPreferences={(containerHeight) =>
            deriveDisplayPreferences(
              lineHeightPx,
              targetVerticalPositionPx,
              targetDisplayLines,
              containerHeight,
            )
          }
          fillParentHeight
          contentPadding="clamp(0.35rem, 1.5vmin, 1rem)"
          idleReengageMs={IDLE_REENGAGE_MS}
          announceUpdates={!isTranslationRunning}
        />
      </Box>
      {isTranslationRunning ? (
        <Box sx={{ flex: '0 0 auto' }}>
          <TranslatedCaptionsPanel
            segments={translatedSegments}
            status={translationStatus}
            targetLanguage={activeTargetLanguage}
            targetLanguageLabel={languageDisplayName(activeTargetLanguage)}
            downloadProgress={translationDownloadProgress}
            errorMessage={translationErrorMessage}
            wordSpacingEm={wordSpacingEm}
            fontSizePx={fontSizePx}
            lineHeightPx={lineHeightPx}
            idleReengageMs={IDLE_REENGAGE_MS}
          />
        </Box>
      ) : null}
    </Box>
  );
};

/**
 * Caption column shared by the audience display and the wall panel.
 * Font size is a percent of this surface's own caption height.
 */
export const RoomCaptionView = ({ surface }: { surface: CaptionSurface }) => (
  <TranscriptionDisplayProvider>
    <CaptionBody surface={surface} />
  </TranscriptionDisplayProvider>
);
