import { ThemeProvider, createTheme } from '@mui/material/styles';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeAll, describe, expect, it } from 'vitest';

import { MicrophoneService } from '@scribear/microphone-store';
import { TranscriptionDisplayProvider } from '@scribear/transcription-display-ui';

import { DisplaySettingsPanel } from '#src/features/touchscreen/components/display-settings-panel';
import { createAppStore } from '#src/store/store';

class MemoryBroadcastChannel {
  addEventListener(): void {
    // Tabs are not open in this test, so nothing is listening.
  }
  removeEventListener(): void {
    // No listeners were registered.
  }
  postMessage(): void {
    // Settings stay in this tab's store; there is no second tab to notify.
  }
  close(): void {
    // Nothing to release.
  }
}

beforeAll(() => {
  if (typeof globalThis.BroadcastChannel === 'undefined') {
    Object.defineProperty(globalThis, 'BroadcastChannel', {
      value: MemoryBroadcastChannel,
      configurable: true,
    });
  }
});

describe('DisplaySettingsPanel', () => {
  it('shows font size and vertical position as percents of the display', () => {
    const store = createAppStore(new MicrophoneService());

    render(
      <Provider store={store}>
        <ThemeProvider theme={createTheme()}>
          <TranscriptionDisplayProvider>
            <DisplaySettingsPanel />
          </TranscriptionDisplayProvider>
        </ThemeProvider>
      </Provider>,
    );

    const fontSize = screen.getByRole('slider', { name: 'Font size' });
    expect(fontSize).toBeVisible();
    expect(fontSize).toHaveAttribute('aria-valuemin', '0');
    expect(fontSize).toHaveAttribute('aria-valuemax', '100');
    expect(fontSize).toHaveAttribute('aria-valuenow');
    // End labels sit beside the track (not absolute mark labels under it),
    // so they cannot overlap the next section heading.
    expect(
      screen.getAllByText((_, node) => node?.textContent === '0%').length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      screen.getAllByText((_, node) => node?.textContent === '100%').length,
    ).toBeGreaterThanOrEqual(2);

    const vertical = screen.getByRole('slider', { name: 'Vertical position' });
    expect(vertical).toBeVisible();
    expect(vertical).toHaveAttribute('aria-valuemin', '0');
    expect(vertical).toHaveAttribute('aria-valuemax', '100');
    expect(vertical).toHaveAttribute(
      'aria-valuetext',
      expect.stringMatching(/percent of the display height/),
    );
    expect(vertical).toHaveAttribute('aria-valuenow');

    expect(screen.getByText('Theme Customization')).toBeVisible();
    expect(screen.getByText('Transcription Text')).toBeVisible();
    expect(screen.getByText('Show join code on display')).toBeVisible();
    expect(
      screen.queryByText(/percent of each screen's caption height/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+ px/)).not.toBeInTheDocument();
  });
});
