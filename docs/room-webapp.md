# Room surfaces in the kiosk webapp

How a classroom device runs three screens from `apps/kiosk-webapp`: what stays
in the browser, and what Postgres and Redis are for.

The classic kiosk page is still `/`. Room routes live on the same app so the
session, audio, and websocket stack is not copied into a second webapp.

## Screens

| Route | Role |
| --- | --- |
| `/` | Classic kiosk. Source device UI already shipped with ScribeAR. |
| `/touchscreen` | Host controls. Activation, microphone, mute, schedule, and display settings. |
| `/display` | Audience captions. Receives transcript text. Shows the join code and QR when the touchscreen has that switch on. |
| `/wall-panel` | Hallway or podium screen. Can run alone: activation, mute, schedule, rolling captions, join code, and QR. |

In development, Vite serves the kiosk app on port 3001 and proxies
`/api/session-manager` to port 8001 and `/api/node-server` (including
WebSocket) to port 8002. In deployment, nginx exposes the classic kiosk at
`/kiosk/` and the room routes at `/room/` (so `/room/touchscreen` is the host
screen). Both prefixes are served by the kiosk-webapp container.

```mermaid
flowchart LR
  subgraph device [One room device]
    touch["/touchscreen"]
    display["/display"]
    wall["/wall-panel"]
  end

  touch --- channel["BroadcastChannel\nscribear-room-display"]
  display --- channel
  wall --- channel

  touch --> sm["Session manager :8001"]
  touch --> ns["Node server :8002"]
  display --> sm
  display --> ns
  wall --> sm
  wall --> ns
```

## What stays on the device

Display preferences are not posted to the server. `redux-remember` writes them
to `localStorage`. Tabs on the same device copy them through `BroadcastChannel`
(`scribear-room-display`).

Messages on that channel:

- `MIRROR_ACTION` — a Redux action applied by the other tabs. Covers font size,
  theme, caption layout, join-code visibility, translation segments, and the
  session identity the display needs to paint.
- `REQUEST_SNAPSHOT` — a tab that just opened asks a controller for the current
  settings. The touchscreen also sends the translation snapshot. The wall panel
  does not send an empty translation snapshot.
- `DISPLAY_METRICS` — caption-area size from `/display` or `/wall-panel`. The
  touchscreen prefers the display's metrics. Font size is a percent (`0`–`100`)
  of the largest glyph that still fits with line-height **and** leaves room for
  a long word across the caption width, so 100% does not clip vertically or
  horizontally. Vertical position is a percent of free travel under that line
  box. Each screen turns the same percents into its own pixels. Until a display
  reports in, sliders assume a 1080×1920 caption area.

The only credential the server issues to the browser is the HTTP-only
`DEVICE_TOKEN` cookie, set when the activation code is accepted.

```mermaid
flowchart TB
  subgraph local [Browser on this device]
    ls["localStorage\nredux-remember"]
    bc["BroadcastChannel"]
    cookie["DEVICE_TOKEN cookie"]
  end

  touch["Touchscreen"] --> ls
  touch --> bc
  bc --> display["Display and wall panel"]
  display --> bc

  touch -->|"activation code"| sm["Session manager"]
  sm -->|"Set-Cookie"| cookie
```

Settings on the touchscreen open from a bar on the left edge. That page shows
font size, join-code visibility, theme, caption layout, and translated captions
without extra collapsed sections. Translated captions still confirm before a
language model download, and the language list is a select because there are
many languages.

Translation runs only on the touchscreen. The model download needs a user
gesture. The display and wall panel render the segments the touchscreen
broadcasts.

Controller tabs use `KioskService`, the same session and audio client as `/`.
`/display` does not start that service. It exchanges the device cookie for a
receive-only token and opens `transcriptionStreamClient`.

## A live session

1. An admin registers the device and assigns it to a room. The touchscreen (or
   a standalone wall panel) submits the 8-character activation code.
2. Session manager stores the device and room in Postgres and sets
   `DEVICE_TOKEN`.
3. The touchscreen long-polls `scheduleManagement.mySchedule`. Upcoming and
   active sessions come from that payload.
4. When a session is active, `sessionAuth.exchangeDeviceToken` turns the device
   cookie into a session token.
5. The touchscreen opens `transcriptionStreamSource` on the node server,
   authenticates in the WebSocket handshake, and sends microphone audio as SAFP
   frames (`@scribear/audio-frame-protocol`). Mute is local plus a
   `SOURCE_STATE` message. There is no mute HTTP call.
6. The node server transcribes and sends `TRANSCRIPT` (and session status, time
   sync, and latency) back on that socket.
7. `/display` exchanges the same cookie for a receive-only token and opens
   `transcriptionStreamClient`. It does not send audio.
8. `sessionAuth.fetchJoinCode` returns the current code and the next one. The
   touchscreen refreshes it on a timer. The display shows it only when the
   local "show join code" setting is on. The QR encodes a client-webapp URL
   with that code.

```mermaid
sequenceDiagram
  participant Admin
  participant Touch as Touchscreen
  participant SM as Session manager
  participant PG as Postgres
  participant NS as Node server
  participant Disp as Display

  Admin->>SM: Create device, room, session
  SM->>PG: Store device, room, schedule, join codes
  Touch->>SM: Activate with code
  SM-->>Touch: DEVICE_TOKEN cookie
  loop Schedule
    Touch->>SM: my-schedule long-poll
    SM->>PG: Read room schedule
    SM-->>Touch: Sessions
  end
  Touch->>SM: exchange-device-token
  SM-->>Touch: Session token
  Touch->>NS: WebSocket source, AUTH, audio frames
  NS-->>Touch: TRANSCRIPT
  Touch->>Disp: BroadcastChannel settings and translation
  Disp->>SM: exchange-device-token
  SM-->>Disp: Receive-only token
  Disp->>NS: WebSocket client, AUTH
  NS-->>Disp: TRANSCRIPT
  Disp->>Touch: Caption height
```

## Postgres and Redis

Postgres (`scribear-db`) is the record of devices, rooms, sessions, the
schedule, and join codes. The kiosk app never connects to it. Session manager
does.

Redis is not a cache for any of that. The node server publishes fleet telemetry
to Redis only when `REDIS_URL` is set. Each instance writes a snapshot of
itself and its sessions on a heartbeat. Those keys expire after a few missed
heartbeats, so a dead process disappears without a cleanup job. Small status
changes also go out on a pub/sub channel. A dashboard can then see every node
without calling each one.

Transcription does not wait on Redis. If Redis is down, or `REDIS_URL` is
empty, captions continue. The fleet view is what stops updating. A local node
server often starts with publishing disabled for that reason.

```mermaid
flowchart LR
  room["Kiosk webapp room routes"] --> sm["Session manager"]
  room --> ns["Node server"]
  sm --> pg["Postgres\ndevices, rooms,\nsessions, join codes"]
  ns -->|"captions and audio\nalways"| room
  ns -.->|"telemetry only\nif REDIS_URL is set"| redis["Redis\nsnapshots and pub/sub"]
  dash["Fleet dashboard"] -.-> redis
```
