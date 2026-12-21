import { afterEach, describe, expect, it } from 'vitest';

import { appPathname, appSurface, routerBasename } from '#src/app/room-route';

const setPath = (path: string) => {
  window.history.replaceState({}, '', path);
};

afterEach(() => {
  setPath('/');
});

describe('room-route', () => {
  it('treats / as the classic kiosk', () => {
    setPath('/');
    expect(routerBasename()).toBeUndefined();
    expect(appPathname()).toBe('/');
    expect(appSurface()).toBe('kiosk');
  });

  it('strips the /room deploy prefix', () => {
    setPath('/room/touchscreen');
    expect(routerBasename()).toBe('/room');
    expect(appPathname()).toBe('/touchscreen');
    expect(appSurface()).toBe('touchscreen');
  });

  it('strips the /kiosk deploy prefix', () => {
    setPath('/kiosk/display');
    expect(routerBasename()).toBe('/kiosk');
    expect(appPathname()).toBe('/display');
    expect(appSurface()).toBe('display');
  });

  it('does not treat /wall-panel as a room surface', () => {
    setPath('/wall-panel');
    expect(appSurface()).toBe('kiosk');
  });
});
