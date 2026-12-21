import { createContext, use } from 'react';

/**
 * Shared container size state used to compute bounded display preferences and
 * (for room) width-aware font ceilings.
 */
interface TranscriptionDisplayHeightContextValue {
  containerHeightPx: number;
  containerWidthPx: number;
  setContainerHeightPx: (height: number) => void;
  setContainerWidthPx: (width: number) => void;
}

// React context object for the transcription display container size. Populated by `TranscriptionDisplayProvider`.
export const TranscriptionDisplayHeightContext =
  createContext<TranscriptionDisplayHeightContextValue | null>(null);

/**
 * Reads `TranscriptionDisplayHeightContext`. Throws if used outside a `TranscriptionDisplayProvider`.
 */
export const useTranscriptionDisplayHeight = () => {
  const context = use(TranscriptionDisplayHeightContext);
  if (!context) {
    throw new Error(
      'useTranscriptionDisplayHeight must be used within a TranscriptionDisplayProvider',
    );
  }
  return context;
};
