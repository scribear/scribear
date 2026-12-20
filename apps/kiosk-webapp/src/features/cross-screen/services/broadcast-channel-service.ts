import type { UnknownAction } from '@reduxjs/toolkit';

import type { CaptionSurface } from '#src/features/cross-screen/caption-height-channel';

export enum BroadcastMessageType {
  /**
   * A Redux action mirrored between tabs on this device.
   * The receiving tab dispatches `action` verbatim into its own store.
   * Display settings travel this way and are never sent to the server:
   * the touchscreen, wall panel, and audience display are one machine.
   */
  MIRROR_ACTION = 'MIRROR_ACTION',
  /**
   * Sent by a tab on connect to ask another tab to push its current
   * cross-screen state. The reply is a series of MIRROR_ACTION messages.
   */
  REQUEST_SNAPSHOT = 'REQUEST_SNAPSHOT',
  /**
   * Caption-area size measured by a display or wall-panel tab, so the
   * touchscreen can size layout sliders for that screen.
   */
  DISPLAY_METRICS = 'DISPLAY_METRICS',
}

export type BroadcastMessage =
  | { type: BroadcastMessageType.MIRROR_ACTION; action: UnknownAction }
  | { type: BroadcastMessageType.REQUEST_SNAPSHOT }
  | {
      type: BroadcastMessageType.DISPLAY_METRICS;
      captionHeightPx: number;
      captionWidthPx?: number;
      surface: CaptionSurface;
    };

const VALID_MESSAGE_TYPES = new Set<string>(
  Object.values(BroadcastMessageType),
);

const isCaptionSurface = (value: unknown): value is CaptionSurface =>
  value === 'display' || value === 'wall-panel';

function isBroadcastMessage(data: unknown): data is BroadcastMessage {
  if (data === null || typeof data !== 'object') return false;
  const record = data as Record<string, unknown>;
  const type = record['type'];
  if (typeof type !== 'string' || !VALID_MESSAGE_TYPES.has(type)) {
    return false;
  }
  if (type === (BroadcastMessageType.MIRROR_ACTION as string)) {
    const action = record['action'] as
      | Record<string, unknown>
      | null
      | undefined;
    return (
      action !== null &&
      typeof action === 'object' &&
      typeof action['type'] === 'string'
    );
  }
  if (type === (BroadcastMessageType.DISPLAY_METRICS as string)) {
    const widthOk =
      record['captionWidthPx'] === undefined ||
      typeof record['captionWidthPx'] === 'number';
    return (
      typeof record['captionHeightPx'] === 'number' &&
      widthOk &&
      isCaptionSurface(record['surface'])
    );
  }
  return true;
}

export class BroadcastChannelService {
  private _channel: BroadcastChannel;

  constructor() {
    this._channel = new BroadcastChannel('scribear-room-display');
  }

  send(message: BroadcastMessage): void {
    this._channel.postMessage(message);
  }

  onMessage(handler: (message: BroadcastMessage) => void): () => void {
    const listener = (event: MessageEvent) => {
      if (isBroadcastMessage(event.data)) {
        handler(event.data);
      }
    };
    this._channel.addEventListener('message', listener);
    return () => {
      this._channel.removeEventListener('message', listener);
    };
  }

  close(): void {
    this._channel.close();
  }
}
