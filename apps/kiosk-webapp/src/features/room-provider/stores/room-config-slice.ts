import { type PayloadAction, createSlice } from '@reduxjs/toolkit';

import type { RootState } from '#src/store/store';

/**
 * Shape of the `roomConfig` Redux slice. Stores the registered device name
 * and device UID. Persisted across reloads so an activated device stays
 * activated without re-entering the code.
 *
 * `activeSessionId` lives on the `roomService` slice (not persisted): it is
 * runtime schedule state owned by `RoomService`. Persisting it made
 * `/display` show LIVE from a stale localStorage value while the
 * touchscreen's `RoomService` had already returned to IDLE.
 *
 * The pre-rearchitect fields `prevEventId` and `sessionRefreshToken` were
 * removed when the session-manager client surface flipped: the schedule
 * long-poll tracks its own `roomScheduleVersion` cursor internally, and
 * source-device session tokens are reissued by re-calling
 * `exchangeDeviceToken` rather than refresh tokens.
 */
export interface RoomConfigSliceState {
  deviceName: string | null;
  deviceId: string | null;
}

const initialState: RoomConfigSliceState = {
  deviceName: null,
  deviceId: null,
};

/**
 * Selects the registered device name, or `null` if not yet registered.
 */
export const selectDeviceName = (state: RootState) =>
  state.roomConfig.deviceName;
/**
 * Selects the device UID, or `null` if not yet set.
 */
export const selectDeviceId = (state: RootState) => state.roomConfig.deviceId;

/**
 * Redux slice storing the room device registration details.
 */
export const roomConfigSlice = createSlice({
  name: 'roomConfig',
  initialState,
  reducers: {
    setDeviceName: (state, action: PayloadAction<string | null>) => {
      state.deviceName = action.payload;
    },
    setDeviceId: (state, action: PayloadAction<string | null>) => {
      state.deviceId = action.payload;
    },
  },
});

export const roomConfigReducer = roomConfigSlice.reducer;

export const { setDeviceName, setDeviceId } = roomConfigSlice.actions;
