# Room surfaces: changes to the existing codebase

Room control and audience display used to live in a separate `apps/room-webapp`.
That duplicated the kiosk session, audio, and websocket stack. The room screens
now live in `apps/kiosk-webapp`, and `/room/` is served by the kiosk container.

## What landed in `apps/kiosk-webapp`

- `/` remains the classic kiosk.
- `/touchscreen`, `/display`, and `/wall-panel` are the room surfaces.
- Controller tabs (`/touchscreen`, `/wall-panel`) run `KioskService`.
- `/display` stays receive-only: device cookie, receive token,
  `transcriptionStreamClient`, and BroadcastChannel settings from the controller.
- Display preferences stay on the device (`localStorage` + BroadcastChannel).
- nginx `/room/` proxies to `kiosk-webapp`. There is no `room-webapp` image.

## Shared library changes

Room caption layout needed a few optional hooks on shared UI:

- caption container width, used to keep 100% font size from clipping a long word
- optional caption padding
- drawer sections that can stay open on the touchscreen settings page
- `replaceTranslatedSegments`, so a display tab can apply a translation snapshot

Defaults match the previous kiosk, client, and standalone behaviour.

## Protocol

The room surfaces use the same client surface as the kiosk:

- `deviceManagement.activateDevice` / `getMyDevice`
- `scheduleManagement.mySchedule`
- `sessionAuth.exchangeDeviceToken` / `fetchJoinCode`
- `transcriptionStreamSource` on controller tabs
- `transcriptionStreamClient` on `/display`
- SAFP audio frames, handshake `AUTH`, and `SOURCE_STATE` for mute
