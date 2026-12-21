import { ThemeProvider, createTheme } from '@mui/material/styles';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeAll, describe, expect, it } from 'vitest';

import { MicrophoneService } from '@scribear/microphone-store';
import { TranscriptionDisplayProvider } from '@scribear/transcription-display-ui';

import { setShowJoinCode } from '#src/features/cross-screen/stores/display-settings-slice';
import { DisplayLive } from '#src/features/display/components/display-live';
import { setJoinCode } from '#src/features/room-provider/stores/room-service-slice';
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
  if (typeof Element.prototype.scrollTo !== 'function') {
    Element.prototype.scrollTo = () => {
      // jsdom does not implement scrolling.
    };
  }
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe(): void {
        // The caption area is not laid out in jsdom.
      }
      unobserve(): void {
        // Nothing was observed.
      }
      disconnect(): void {
        // Nothing to release.
      }
    };
  }
});

describe('DisplayLive', () => {
  it('shows the client address next to the join code', () => {
    const store = createAppStore(new MicrophoneService());
    store.dispatch(
      setJoinCode({ joinCode: 'ABC123', expiresAtUnixMs: Date.now() + 60_000 }),
    );
    store.dispatch(setShowJoinCode(true));

    render(
      <Provider store={store}>
        <ThemeProvider theme={createTheme()}>
          <TranscriptionDisplayProvider>
            <DisplayLive />
          </TranscriptionDisplayProvider>
        </ThemeProvider>
      </Provider>,
    );

    expect(screen.getByText(/Join Code: ABC123/)).toBeVisible();
    expect(screen.getByText(/and enter the code/)).toBeVisible();
    expect(
      screen.getByText('https://scribear.illinois.edu/client/'),
    ).toBeVisible();
    expect(document.body.textContent).not.toContain('localhost');
  });
});
