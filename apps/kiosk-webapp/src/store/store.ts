import { configureStore } from '@reduxjs/toolkit';
import { rememberEnhancer, rememberReducer } from 'redux-remember';

import { appLayoutPreferencesReducer } from '@scribear/app-layout-store';
import {
  TranslationService,
  createLiveTranslationMiddleware,
  liveTranslationPreferencesReducer,
  liveTranslationServiceReducer,
} from '@scribear/live-translation-store';
import {
  createMicrophoneServiceMiddleware,
  microphonePreferencesReducer,
  microphoneServiceReducer,
} from '@scribear/microphone-store';
import type { MicrophoneService } from '@scribear/microphone-store';
import {
  appInitialization,
  reduxRememberReducer,
} from '@scribear/redux-remember-store';
import { themePreferencesReducer } from '@scribear/theme-customization-store';
import { transcriptionContentReducer } from '@scribear/transcription-content-store';
import { transcriptionDisplayPreferencesReducer } from '@scribear/transcription-display-store';
import {
  createUrlConfigMiddleware,
  urlConfigReducer,
} from '@scribear/url-config-store';

import { appSurface, isTouchscreenTab } from '#src/app/room-route';
import { createCrossScreenMiddleware } from '#src/features/cross-screen/stores/cross-screen-middleware';
import { displayMetricsReducer } from '#src/features/cross-screen/stores/display-metrics-slice';
import { displaySettingsReducer } from '#src/features/cross-screen/stores/display-settings-slice';
import { createKioskMiddleware } from '#src/features/kiosk-provider/stores/kiosk-middleware';
import { kioskReducer } from '#src/features/kiosk-provider/stores/kiosk-slice';
import { splitScreenPreferencesReducer } from '#src/features/kiosk-split-screen/stores/split-screen-preferences-slice';
import { roomConfigReducer } from '#src/features/room-provider/stores/room-config-slice';
import { createRoomServiceMiddleware } from '#src/features/room-provider/stores/room-service-middleware';
import { roomServiceReducer } from '#src/features/room-provider/stores/room-service-slice';
import { urlConfigSchemas } from '#src/features/url-config/schemas/url-config-schemas';

/**
 * Redux reducers map for the kiosk webapp store. The classic kiosk slice has
 * no persisted state - the only persisted credential is the `DEVICE_TOKEN`
 * cookie. Room surfaces add display settings and the mirrored device identity
 * the audience display reads.
 */
const reducers = {
  reduxRemember: reduxRememberReducer,
  urlConfig: urlConfigReducer,
  appLayoutPreferences: appLayoutPreferencesReducer,
  themePreferences: themePreferencesReducer,
  transcriptionContent: transcriptionContentReducer,
  transcriptionDisplayPreferences: transcriptionDisplayPreferencesReducer,
  microphonePreferences: microphonePreferencesReducer,
  microphoneService: microphoneServiceReducer,
  kiosk: kioskReducer,
  splitScreenPreferences: splitScreenPreferencesReducer,
  liveTranslationPreferences: liveTranslationPreferencesReducer,
  liveTranslationService: liveTranslationServiceReducer,
  roomConfig: roomConfigReducer,
  roomService: roomServiceReducer,
  displaySettings: displaySettingsReducer,
  displayMetrics: displayMetricsReducer,
};

// Slice keys that are persisted to `localStorage` via redux-remember. The
// kiosk and room-service slices stay out: runtime session state is rebuilt
// from API responses, or mirrored onto `/display` over BroadcastChannel.
export const rememberedKeys: (keyof typeof reducers)[] = [
  'appLayoutPreferences',
  'microphonePreferences',
  'splitScreenPreferences',
  'themePreferences',
  'transcriptionDisplayPreferences',
  'liveTranslationPreferences',
  'roomConfig',
  'displaySettings',
];

// Combined root reducer with redux-remember support.
export const rootReducer = rememberReducer(reducers);

// Creates and returns the configured Redux store for the kiosk webapp.
export const createAppStore = (microphoneService: MicrophoneService) => {
  const surface = appSurface();
  // Translation on the classic kiosk starts from its own menu. On room
  // surfaces only the touchscreen downloads a model; display and wall panel
  // render the segments that tab broadcasts.
  const translationService =
    surface === 'kiosk' || isTouchscreenTab() ? new TranslationService() : null;

  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) => {
      const middleware = getDefaultMiddleware()
        .concat(createUrlConfigMiddleware(urlConfigSchemas))
        .concat(createMicrophoneServiceMiddleware(microphoneService))
        .concat(createKioskMiddleware(microphoneService))
        .concat(createRoomServiceMiddleware(microphoneService))
        .concat(createCrossScreenMiddleware());
      return translationService === null
        ? middleware
        : middleware.concat(
            createLiveTranslationMiddleware(translationService),
          );
    },
    enhancers: (getDefaultEnhancers) =>
      getDefaultEnhancers().prepend(
        rememberEnhancer(window.localStorage, rememberedKeys, {
          initActionType: appInitialization.type,
        }),
      ),
  });

  store.dispatch(appInitialization());

  return store;
};

// TypeScript type of the full Redux state tree for the kiosk webapp.
export type RootState = ReturnType<typeof rootReducer>;
// TypeScript type of the store's `dispatch` function, including thunk support.
export type AppDispatch = ReturnType<typeof createAppStore>['dispatch'];
// TypeScript type of the configured Redux store instance.
export type AppStore = ReturnType<typeof createAppStore>;
