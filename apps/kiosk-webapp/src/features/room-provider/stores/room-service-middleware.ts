import { type Middleware } from '@reduxjs/toolkit';

import {
  type MicrophoneService,
  activateMicrophone,
} from '@scribear/microphone-store';
import {
  appInitialization,
  rememberRehydrated,
} from '@scribear/redux-remember-store';
import type { Session } from '@scribear/session-manager-schema';
import {
  handleTranscript,
  recordLatency,
} from '@scribear/transcription-content-store';

import { isControllerTab } from '#src/app/room-route';
import { KioskService } from '#src/features/kiosk-provider/services/kiosk-service';
import {
  KioskLifecycle,
  SessionConnectionStatus,
} from '#src/features/kiosk-provider/services/kiosk-service-status';
import type { RootState } from '#src/store/store';

import { RoomServiceStatus } from '../services/room-service-status';
import { setDeviceId, setDeviceName } from './room-config-slice';
import {
  type UpcomingSession,
  muteToggle,
  registerDevice,
  setActiveSessionId,
  setIsMuted,
  setJoinCode,
  setRoomServiceStatus,
  setSessionStatus,
  setUpcomingSessions,
} from './room-service-slice';

let _activeKioskService: KioskService | null = null;

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    _activeKioskService?.removeAllListeners();
    _activeKioskService?.stop();
    _activeKioskService = null;
  });
}

function computeSessionState(
  session: Session,
  nowMs: number,
): 'UPCOMING' | 'ACTIVE' | 'ENDED' {
  const startMs = Date.parse(session.effectiveStart);
  const endMs =
    session.effectiveEnd !== null ? Date.parse(session.effectiveEnd) : null;
  if (nowMs < startMs) return 'UPCOMING';
  if (endMs !== null && nowMs >= endMs) return 'ENDED';
  return 'ACTIVE';
}

function projectUpcomingSessions(
  sessions: Session[],
  nowMs: number,
): UpcomingSession[] {
  return sessions.map((session) => ({
    sessionId: session.uid,
    startTime: Date.parse(session.effectiveStart),
    endTime:
      session.effectiveEnd !== null ? Date.parse(session.effectiveEnd) : null,
    isActive: computeSessionState(session, nowMs) === 'ACTIVE',
  }));
}

/**
 * Room controller tabs (`/touchscreen`, `/wall-panel`) run the same
 * {@link KioskService} as the classic kiosk page. This middleware maps that
 * service onto the room UX slice the touchscreen and wall panel already read.
 * `/display` stays receive-only and does not start a source session.
 */
export const createRoomServiceMiddleware =
  (microphoneService: MicrophoneService): Middleware<object, RootState> =>
  (store) => {
    _activeKioskService?.removeAllListeners();
    _activeKioskService?.stop();

    if (!isControllerTab() || import.meta.env.MODE === 'test') {
      _activeKioskService = null;
      return (next) => (action) => next(action);
    }

    const kioskService = new KioskService(microphoneService);
    _activeKioskService = kioskService;

    let lifecycle = KioskLifecycle.INITIALIZING;
    let connectionStatus = SessionConnectionStatus.CONNECTING;
    let registering = false;
    let registrationFailed = false;
    let muted = false;

    const refreshRoomStatus = () => {
      if (registering) {
        store.dispatch(setRoomServiceStatus(RoomServiceStatus.REGISTERING));
        return;
      }
      if (registrationFailed) {
        store.dispatch(
          setRoomServiceStatus(RoomServiceStatus.REGISTRATION_ERROR),
        );
        return;
      }
      switch (lifecycle) {
        case KioskLifecycle.UNREGISTERED:
          store.dispatch(
            setRoomServiceStatus(RoomServiceStatus.NOT_REGISTERED),
          );
          return;
        case KioskLifecycle.IDLE:
          store.dispatch(setRoomServiceStatus(RoomServiceStatus.IDLE));
          return;
        case KioskLifecycle.ACTIVE:
          if (connectionStatus === SessionConnectionStatus.TERMINAL) {
            store.dispatch(setRoomServiceStatus(RoomServiceStatus.ERROR));
            return;
          }
          if (connectionStatus === SessionConnectionStatus.CONNECTING) {
            store.dispatch(
              setRoomServiceStatus(RoomServiceStatus.SESSION_CONNECTING),
            );
            return;
          }
          if (connectionStatus === SessionConnectionStatus.DISCONNECTED) {
            store.dispatch(
              setRoomServiceStatus(RoomServiceStatus.SESSION_ERROR),
            );
            return;
          }
          store.dispatch(
            setRoomServiceStatus(
              muted ? RoomServiceStatus.ACTIVE_MUTE : RoomServiceStatus.ACTIVE,
            ),
          );
          return;
        case KioskLifecycle.INITIALIZING:
        default:
          store.dispatch(setRoomServiceStatus(RoomServiceStatus.INACTIVE));
      }
    };

    kioskService.on('lifecycleChange', (next) => {
      lifecycle = next;
      refreshRoomStatus();
    });
    kioskService.on('connectionStatus', (next) => {
      connectionStatus = next;
      refreshRoomStatus();
    });
    kioskService.on('deviceInfo', (device) => {
      if (device === null) {
        store.dispatch(setDeviceName(null));
        store.dispatch(setDeviceId(null));
        return;
      }
      store.dispatch(setDeviceName(device.name));
      store.dispatch(setDeviceId(device.uid));
      store.dispatch(activateMicrophone());
    });
    kioskService.on('scheduleUpdated', (sessions) => {
      store.dispatch(
        setUpcomingSessions(projectUpcomingSessions(sessions, Date.now())),
      );
    });
    kioskService.on('activeSession', (info) => {
      if (info === null) {
        store.dispatch(setActiveSessionId(null));
        store.dispatch(setSessionStatus(null));
        store.dispatch(setIsMuted(false));
        muted = false;
        kioskService.unmute();
        return;
      }
      store.dispatch(setActiveSessionId(info.sessionUid));
    });
    kioskService.on('sessionStatus', (status) => {
      store.dispatch(
        setSessionStatus({
          transcriptionServiceConnected: status.transcriptionServiceConnected,
          sourceDeviceConnected: status.sourceDeviceConnected,
        }),
      );
    });
    kioskService.on('transcript', (event) => {
      store.dispatch(handleTranscript(event));
    });
    kioskService.on('latency', (sample) => {
      store.dispatch(recordLatency(sample));
    });
    kioskService.on('joinCode', (codes) => {
      if (codes === null) {
        store.dispatch(setJoinCode(null));
        return;
      }
      store.dispatch(
        setJoinCode({
          joinCode: codes.current.joinCode,
          expiresAtUnixMs: Date.parse(codes.current.validEnd),
        }),
      );
    });
    kioskService.on('registrationError', (message) => {
      registering = false;
      registrationFailed = message !== null;
      refreshRoomStatus();
    });
    kioskService.on('error', (fault) => {
      if (fault?.severity === 'error') {
        store.dispatch(setRoomServiceStatus(RoomServiceStatus.ERROR));
      }
    });

    return (next) => (action) => {
      const result = next(action);

      if (appInitialization.match(action) || rememberRehydrated.match(action)) {
        kioskService.start();
      }

      if (registerDevice.match(action)) {
        registering = true;
        registrationFailed = false;
        refreshRoomStatus();
        void kioskService.activateDevice(action.payload).finally(() => {
          registering = false;
          refreshRoomStatus();
        });
      }

      if (muteToggle.match(action)) {
        muted = action.payload;
        if (muted) {
          kioskService.mute();
        } else {
          kioskService.unmute();
        }
        store.dispatch(setIsMuted(muted));
        refreshRoomStatus();
      }

      return result;
    };
  };
