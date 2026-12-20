---
'@scribear/kiosk-webapp': minor
'@scribear/scribear-nginx': patch
'@scribear/transcription-display-ui': minor
'@scribear/live-translation-ui': patch
'@scribear/theme-customization-ui': patch
'@scribear/core-ui': patch
'@scribear/live-translation-store': patch
---

Move the room touchscreen, audience display, and wall panel into the kiosk
webapp so those screens share the kiosk session and audio stack.

`/room/` is served by the kiosk container. The classic kiosk page stays at `/`
and `/kiosk/`.
