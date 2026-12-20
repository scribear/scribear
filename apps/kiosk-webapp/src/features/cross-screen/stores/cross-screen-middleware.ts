import type { Middleware, UnknownAction } from '@reduxjs/toolkit';

import {
  appendTranslatedSegment,
  clearTranslatedSegments,
  disableTranslation,
  enableTranslation,
  replaceTranslatedSegments,
  setTargetLanguage,
  setTranslationServiceState,
} from '@scribear/live-translation-store';
import { createNodeServerClient } from '@scribear/node-server-client';
import {
  TranscriptionStreamClientMessageType,
  TranscriptionStreamServerMessageType,
} from '@scribear/node-server-schema';
import {
  appInitialization,
  rememberRehydrated,
} from '@scribear/redux-remember-store';
import { createSessionManagerClient } from '@scribear/session-manager-client';
import {
  setAccentColor,
  setBackgroundColor,
  setTheme,
  setTranscriptionColor,
} from '@scribear/theme-customization-store';
import { handleTranscript } from '@scribear/transcription-content-store';
import {
  resetTranscriptionDisplayPreferences,
  setFontSizePx,
  setLineHeightMultipler,
  setTargetDisplayLines,
  setTargetVerticalPositionPx,
  setWordSpacingEm,
} from '@scribear/transcription-display-store';

import {
  isControllerTab,
  isDisplayTab,
  isRoomSurface,
  isTouchscreenTab,
  isWallPanelTab,
} from '#src/app/room-route';
import {
  setDeviceId,
  setDeviceName,
} from '#src/features/room-provider/stores/room-config-slice';
import {
  setActiveSessionId,
  setJoinCode,
  setUpcomingSessions,
} from '#src/features/room-provider/stores/room-service-slice';
import type { RootState } from '#src/store/store';

import { registerCaptionHeightSender } from '../caption-height-channel';
import {
  BroadcastChannelService,
  BroadcastMessageType,
} from '../services/broadcast-channel-service';
import { setRemoteCaptionHeight } from './display-metrics-slice';
import {
  setFontSizePercent,
  setShowJoinCode,
  setVerticalPositionPercent,
} from './display-settings-slice';

// Local UI state mirrored between tabs on this device. None of these are
// written to the session socket; the room service only sends audio, auth,
// and source-state frames.
const MIRRORED_ACTION_TYPES: ReadonlySet<string> = new Set<string>([
  setFontSizePercent.type,
  setVerticalPositionPercent.type,
  setShowJoinCode.type,
  setDeviceName.type,
  setDeviceId.type,
  setActiveSessionId.type,
  setJoinCode.type,
  setUpcomingSessions.type,
  setTheme.type,
  setBackgroundColor.type,
  setAccentColor.type,
  setTranscriptionColor.type,
  setWordSpacingEm.type,
  setFontSizePx.type,
  setLineHeightMultipler.type,
  setTargetVerticalPositionPx.type,
  setTargetDisplayLines.type,
  resetTranscriptionDisplayPreferences.type,
  enableTranslation.type,
  disableTranslation.type,
  setTargetLanguage.type,
  setTranslationServiceState.type,
  appendTranslatedSegment.type,
  replaceTranslatedSegments.type,
  clearTranslatedSegments.type,
]);

const isMirroredAction = (action: unknown): action is UnknownAction =>
  action !== null &&
  typeof action === 'object' &&
  typeof (action as { type?: unknown }).type === 'string' &&
  MIRRORED_ACTION_TYPES.has((action as UnknownAction).type);

// Session identity is owned by each controller's RoomService and only needs
// to land on the audience display. Applying it on the other controller would
// let a stale snapshot clobber a live session.
const SESSION_ACTION_TYPES: ReadonlySet<string> = new Set<string>([
  setDeviceName.type,
  setDeviceId.type,
  setActiveSessionId.type,
  setJoinCode.type,
  setUpcomingSessions.type,
]);

// Translation is started on the touchscreen, from the click that still has
// user activation. Re-applying those actions there would call into the
// translator again without a gesture, so the touchscreen ignores its own
// echoes and any snapshot from the wall panel.
const TOUCHSCREEN_OWNED_ACTION_TYPES: ReadonlySet<string> = new Set<string>([
  enableTranslation.type,
  disableTranslation.type,
  setTargetLanguage.type,
  setTranslationServiceState.type,
  appendTranslatedSegment.type,
  replaceTranslatedSegments.type,
  clearTranslatedSegments.type,
]);

export const createCrossScreenMiddleware =
  (): Middleware<object, RootState> => (store) => {
    if (!isRoomSurface() || import.meta.env.MODE === 'test') {
      return (next) => (action) => next(action);
    }

    const broadcastService = new BroadcastChannelService();

    let unsubscribeMessages: (() => void) | null = null;
    let unregisterCaptionSender: (() => void) | null = null;
    // True while applying an action that arrived from another tab, so we
    // don't echo it back onto the channel.
    let applyingRemote = false;

    // Track the display tab's transcription-stream-client connection.
    let currentSessionClientSocket: ReturnType<
      ReturnType<typeof createNodeServerClient>['transcriptionStreamClient']
    > | null = null;
    let currentDisplaySessionId: string | null = null;

    const sessionManagerClient = createSessionManagerClient(
      window.location.origin,
    );

    // The display tab has no RoomService. A remembered name from an older
    // activation would otherwise claim to be a different device than the
    // cookie (or than no cookie). Read the cookie, and in local dev adopt
    // the device that is already live when this browser has none.
    const syncDisplayDevice = async () => {
      const [response] =
        await sessionManagerClient.deviceManagement.getMyDevice({});
      if (response?.status === 200) {
        store.dispatch(setDeviceName(response.data.name));
        store.dispatch(setDeviceId(response.data.uid));
        return;
      }
      if (response?.status === 401) {
        store.dispatch(setDeviceName(null));
        store.dispatch(setDeviceId(null));
      }
    };
    const nodeServerClient = createNodeServerClient(window.location.origin);

    const buildSettingsActions = (state: RootState): UnknownAction[] => {
      const translation = state.liveTranslationPreferences;
      const theme = state.themePreferences;
      const text = state.transcriptionDisplayPreferences;
      return [
        setFontSizePercent(state.displaySettings.fontSizePercent),
        setVerticalPositionPercent(
          state.displaySettings.verticalPositionPercent,
        ),
        setShowJoinCode(state.displaySettings.showJoinCode),
        setDeviceName(state.roomConfig.deviceName),
        setDeviceId(state.roomConfig.deviceId),
        setActiveSessionId(state.roomService.activeSessionId),
        setJoinCode(
          state.roomService.joinCode !== null &&
            state.roomService.joinCodeExpiresAtUnixMs !== null
            ? {
                joinCode: state.roomService.joinCode,
                expiresAtUnixMs: state.roomService.joinCodeExpiresAtUnixMs,
              }
            : null,
        ),
        setUpcomingSessions(state.roomService.upcomingSessions),
        setTheme({
          backgroundColor: theme.backgroundColor,
          accentColor: theme.accentColor,
          transcriptionColor: theme.transcriptionColor,
        }),
        setWordSpacingEm(text.wordSpacingEm),
        setFontSizePx(text.fontSizePx),
        setLineHeightMultipler(text.lineHeightMultipler),
        setTargetVerticalPositionPx(text.targetVerticalPositionPx),
        setTargetDisplayLines(text.targetDisplayLines),
        translation.isTranslationEnabled
          ? enableTranslation(translation.targetLanguage)
          : disableTranslation(),
        setTargetLanguage(translation.targetLanguage),
      ];
    };

    // Translation runs on the touchscreen, where the click that turns it on
    // still has user activation for a model download. Other tabs only render
    // the segments this snapshot carries.
    const buildTranslationActions = (state: RootState): UnknownAction[] => {
      const service = state.liveTranslationService;
      return [
        setTranslationServiceState({
          status: service.status,
          targetLanguage: service.targetLanguage,
          downloadProgress: service.downloadProgress,
          errorMessage: service.errorMessage,
          hasDroppedContent: service.hasDroppedContent,
          droppedCaptions: service.droppedCaptions,
        }),
        replaceTranslatedSegments(service.segments),
      ];
    };

    const sendActions = (actions: UnknownAction[]) => {
      for (const action of actions) {
        broadcastService.send({
          type: BroadcastMessageType.MIRROR_ACTION,
          action,
        });
      }
    };

    const sendSettingsSnapshot = () => {
      sendActions(buildSettingsActions(store.getState()));
    };

    const sendTranslationSnapshot = () => {
      sendActions(buildTranslationActions(store.getState()));
    };

    const connectDisplaySession = async (sessionId: string) => {
      if (currentDisplaySessionId === sessionId) return;

      currentSessionClientSocket?.terminate(1000, 'session-change');
      currentSessionClientSocket = null;
      currentDisplaySessionId = sessionId;

      // Display tabs are non-source devices; `exchangeDeviceToken` issues a
      // RECEIVE_TRANSCRIPTIONS-only token from the DEVICE_TOKEN cookie, which
      // is exactly what the receive-only stream endpoint expects.
      const [authResponse, authError] =
        await sessionManagerClient.sessionAuth.exchangeDeviceToken({
          body: { sessionUid: sessionId },
        });

      if (
        authError !== null ||
        authResponse.status !== 200 ||
        currentDisplaySessionId !== sessionId
      ) {
        return;
      }

      const { sessionToken } = authResponse.data;

      const socket = nodeServerClient.transcriptionStreamClient(
        { params: { sessionUid: sessionId } },
        {
          onHandshake: async (sender, messages) => {
            sender.send({
              type: TranscriptionStreamClientMessageType.AUTH,
              sessionToken,
            });
            await new Promise<void>((resolve) => {
              const onMessage = (msg: {
                type: TranscriptionStreamServerMessageType;
              }) => {
                if (msg.type === TranscriptionStreamServerMessageType.AUTH_OK) {
                  messages.off('message', onMessage);
                  resolve();
                }
              };
              messages.on('message', onMessage);
            });
          },
        },
      );

      if (currentDisplaySessionId !== sessionId) {
        socket.terminate(1000, 'session-change');
        return;
      }

      currentSessionClientSocket = socket;

      socket.on('message', (message) => {
        if (message.type === TranscriptionStreamServerMessageType.TRANSCRIPT) {
          store.dispatch(
            handleTranscript({
              final: message.final,
              inProgress: message.inProgress,
            }),
          );
        }
      });

      socket.on('close', () => {
        if (currentDisplaySessionId === sessionId) {
          currentSessionClientSocket = null;
          currentDisplaySessionId = null;
        }
      });

      socket.start();
    };

    const disconnectDisplaySession = () => {
      currentSessionClientSocket?.terminate(1000, 'disconnect');
      currentSessionClientSocket = null;
      currentDisplaySessionId = null;
    };

    const applyRemote = (action: UnknownAction) => {
      applyingRemote = true;
      try {
        store.dispatch(action);
      } finally {
        applyingRemote = false;
      }
    };

    unsubscribeMessages = broadcastService.onMessage((message) => {
      if (message.type === BroadcastMessageType.MIRROR_ACTION) {
        const actionType = message.action.type;
        if (SESSION_ACTION_TYPES.has(actionType) && !isDisplayTab()) {
          return;
        }
        if (
          TOUCHSCREEN_OWNED_ACTION_TYPES.has(actionType) &&
          isTouchscreenTab()
        ) {
          return;
        }
        applyRemote(message.action);
        return;
      }
      if (message.type === BroadcastMessageType.DISPLAY_METRICS) {
        if (isTouchscreenTab()) {
          store.dispatch(
            setRemoteCaptionHeight({
              heightPx: message.captionHeightPx,
              surface: message.surface,
              ...(message.captionWidthPx === undefined
                ? {}
                : { widthPx: message.captionWidthPx }),
            }),
          );
        }
        return;
      }
      if (isControllerTab()) sendSettingsSnapshot();
      // Only the touchscreen produces translations. A wall-panel snapshot
      // would replace them with an empty list.
      if (isTouchscreenTab()) sendTranslationSnapshot();
    });

    if (!isTouchscreenTab()) {
      // Catch-up for tabs that open after settings have already changed.
      // Defer so the Redux store is fully constructed before the reply
      // dispatches into it (Redux 5+ forbids dispatch during middleware setup).
      queueMicrotask(() => {
        broadcastService.send({ type: BroadcastMessageType.REQUEST_SNAPSHOT });
      });
    }

    if (isDisplayTab() || isWallPanelTab()) {
      unregisterCaptionSender = registerCaptionHeightSender(
        ({ heightPx, widthPx, surface }) => {
          broadcastService.send({
            type: BroadcastMessageType.DISPLAY_METRICS,
            captionHeightPx: heightPx,
            captionWidthPx: widthPx,
            surface,
          });
        },
      );
    }

    if (import.meta.hot) {
      import.meta.hot.dispose(() => {
        disconnectDisplaySession();
        unsubscribeMessages();
        unregisterCaptionSender?.();
        broadcastService.close();
      });
    }

    return (next) => (action) => {
      const result = next(action);

      if (isDisplayTab()) {
        if (
          appInitialization.match(action) ||
          rememberRehydrated.match(action)
        ) {
          void syncDisplayDevice();
        }
        if (
          appInitialization.match(action) ||
          rememberRehydrated.match(action) ||
          setActiveSessionId.match(action)
        ) {
          const { activeSessionId } = store.getState().roomService;
          if (activeSessionId) {
            void connectDisplaySession(activeSessionId);
          } else {
            disconnectDisplaySession();
          }
        }
      }

      if (isControllerTab() && !applyingRemote) {
        if (
          appInitialization.match(action) ||
          rememberRehydrated.match(action)
        ) {
          sendSettingsSnapshot();
          if (isTouchscreenTab()) sendTranslationSnapshot();
        }

        if (isMirroredAction(action)) {
          broadcastService.send({
            type: BroadcastMessageType.MIRROR_ACTION,
            action,
          });
        }
      }

      return result;
    };
  };
