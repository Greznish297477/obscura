/**
 * Инъекция защит в загружаемый документ.
 * Работает только для same-origin/проксируемых страниц; для cross-origin
 * iframe браузерная политика не даёт доступ к contentDocument — там защита
 * ложится на системный WebView (Rust/Android-слой, следующий этап).
 *
 * Здесь — детерминированные, проверяемые преобразования, применяемые
 * к доступному документу: удаление известных трекер-скриптов и
 * нейтрализация canvas-фингерпринта.
 */

/** Останавливает canvas.toDataURL/toBlob от точного фингерпринтинга. */
export const NOISE_CANVAS = `
(() => {
  try {
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      const ctx = this.getContext('2d');
      if (ctx) {
        const { width, height } = this;
        const img = ctx.getImageData(0, 0, width, height);
        // лёгкий детерминированный шум — ломает точный хэш, не ломает картинку
        for (let i = 0; i < img.data.length; i += 4) {
          img.data[i] ^= 1;
        }
        ctx.putImageData(img, 0, 0);
      }
      return origToDataURL.apply(this, args);
    };
    const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      const img = origGetImageData.apply(this, args);
      for (let i = 0; i < img.data.length; i += 4) img.data[i] ^= 1;
      return img;
    };
  } catch (e) { /* noop */ }
})();
`;

/** Убирает WebRTC-утечки локального IP (если включено в настройках). */
export const BLOCK_WEBRTC = `
(() => {
  try {
    if (window.RTCPeerConnection) {
      window.RTCPeerConnection = function () { throw new Error('WebRTC disabled by Obscura'); };
      window.webkitRTCPeerConnection = window.RTCPeerConnection;
    }
  } catch (e) { /* noop */ }
})();
`;

/** Список хостов для удаления script-тегов из DOM. */
const TRACKER_HOSTS = [
  "google-analytics.com", "googletagmanager.com", "connect.facebook.net",
  "doubleclick.net", "scorecardresearch.com", "hotjar.com", "mixpanel.com",
  "segment.io", "amplitude.com", "clarity.ms", "mc.yandex.ru",
];

/**
 * Применяет защиты к документу (same-origin).
 * Возвращает число удалённых трекер-скриптов.
 */
export function applyProtections(
  doc: Document,
  opts: { blockFingerprint: boolean; blockWebRTC: boolean; blockTrackers: boolean }
): number {
  let removed = 0;

  if (opts.blockTrackers) {
    for (const el of Array.from(doc.querySelectorAll("script[src]"))) {
      const src = (el as HTMLScriptElement).src.toLowerCase();
      if (TRACKER_HOSTS.some((h) => src.includes(h))) {
        el.remove();
        removed++;
      }
    }
  }

  try {
    const w = doc.defaultView;
    if (!w) return removed;
    if (opts.blockFingerprint) w.eval(NOISE_CANVAS);
    if (opts.blockWebRTC) w.eval(BLOCK_WEBRTC);
  } catch {
    /* cross-origin или CSP запрещает eval — пропускаем */
  }

  return removed;
}
