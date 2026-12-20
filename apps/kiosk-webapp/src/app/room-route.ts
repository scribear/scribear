/**
 * Which surface this tab is showing. The classic kiosk stays on `/`.
 * Room screens are additional routes on the same app, so a device can open
 * `/touchscreen`, `/display`, or `/wall-panel` without a second webapp.
 */
export type AppSurface = 'kiosk' | 'touchscreen' | 'display' | 'wall-panel';

/**
 * nginx serves this app at `/kiosk/` and `/room/`. React Router needs that
 * prefix as its basename; local Vite serves the app at `/`.
 */
export function routerBasename(): string | undefined {
  const path = window.location.pathname;
  if (path === '/room' || path.startsWith('/room/')) return '/room';
  if (path === '/kiosk' || path.startsWith('/kiosk/')) return '/kiosk';
  return undefined;
}

/**
 * Path inside the app, with the `/kiosk` or `/room` deploy prefix removed.
 */
export function appPathname(): string {
  const path = window.location.pathname;
  const base = routerBasename();
  if (base === undefined) return path;
  const stripped = path.slice(base.length);
  return stripped === '' ? '/' : stripped;
}

export function appSurface(): AppSurface {
  const path = appPathname();
  if (path.startsWith('/touchscreen')) return 'touchscreen';
  if (path.startsWith('/display')) return 'display';
  if (path.startsWith('/wall-panel')) return 'wall-panel';
  return 'kiosk';
}

export function isRoomSurface(): boolean {
  return appSurface() !== 'kiosk';
}

export function isDisplayTab(): boolean {
  return appSurface() === 'display';
}

export function isTouchscreenTab(): boolean {
  return appSurface() === 'touchscreen';
}

export function isWallPanelTab(): boolean {
  return appSurface() === 'wall-panel';
}

/** Touchscreen and wall panel own the source session. Display is receive-only. */
export function isControllerTab(): boolean {
  const surface = appSurface();
  return surface === 'touchscreen' || surface === 'wall-panel';
}
