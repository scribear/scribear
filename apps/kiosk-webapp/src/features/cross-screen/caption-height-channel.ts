/**
 * Which caption surface measured the size. The touchscreen prefers the
 * audience display over the wall panel when both are open.
 */
export type CaptionSurface = 'display' | 'wall-panel';

export interface CaptionMetrics {
  heightPx: number;
  widthPx: number;
  surface: CaptionSurface;
}

type SendCaptionMetrics = (metrics: CaptionMetrics) => void;

let sender: SendCaptionMetrics | null = null;

/**
 * Registers the function that publishes measured caption size to other
 * tabs. The cross-screen middleware owns the BroadcastChannel, so it registers
 * this during setup.
 */
export const registerCaptionHeightSender = (
  send: SendCaptionMetrics,
): (() => void) => {
  sender = send;
  return () => {
    if (sender === send) sender = null;
  };
};

/**
 * Publishes the caption area size of this tab. No-op until the middleware
 * has registered a sender. Height must be positive; width may be zero until
 * measured.
 */
export const publishCaptionHeight = (
  heightPx: number,
  surface: CaptionSurface,
  widthPx = 0,
): void => {
  if (heightPx <= 0) return;
  sender?.({
    heightPx: Math.round(heightPx),
    widthPx: Math.max(0, Math.round(widthPx)),
    surface,
  });
};
