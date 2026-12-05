/**
 * Which steps put CarInfo on this device: each browser keeps "Add to Home
 * Screen" or "Install" in a different place, and an app's own browser
 * (Instagram's, Facebook's) has neither. Read from the browser's
 * description of itself; an iPad says it is a Mac, but has a touch screen.
 */
export type InstallPlatform =
  | 'iphone-safari'
  | 'iphone-browser'
  | 'in-app'
  | 'android-chrome'
  | 'android-samsung'
  | 'android-browser'
  | 'computer-chromium'
  | 'mac-safari'
  | 'computer-other';

export interface DeviceHints {
  userAgent: string;
  maxTouchPoints?: number;
}

/** Apps that open links in a browser of their own. */
const IN_APP =
  /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|TikTok|musical_ly|Line\/|Twitter|GSA\//;
/** Browsers on an iPhone other than Safari: since iOS 16.4 they add to the home screen too. */
const IPHONE_BROWSERS = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo/;
/** Android browsers other than Chrome and Samsung's. */
const ANDROID_BROWSERS = /Firefox|EdgA|OPR\/|Opera|YaBrowser|UCBrowser|DuckDuckGo/;

export function installPlatform({
  userAgent: ua,
  maxTouchPoints = 0,
}: DeviceHints): InstallPlatform {
  const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  const android = /Android/.test(ua);
  if (iphone) {
    // An app's own browser leaves "Safari" out of its description.
    if (IN_APP.test(ua) || !/Safari\//.test(ua)) return 'in-app';
    return IPHONE_BROWSERS.test(ua) ? 'iphone-browser' : 'iphone-safari';
  }
  if (android) {
    if (IN_APP.test(ua) || /; wv\)/.test(ua)) return 'in-app';
    if (/SamsungBrowser/.test(ua)) return 'android-samsung';
    return ANDROID_BROWSERS.test(ua) ? 'android-browser' : 'android-chrome';
  }
  if (/Edg\/|Chrome\//.test(ua) && !/OPR\//.test(ua)) return 'computer-chromium';
  if (/Macintosh/.test(ua) && /Version\/[\d.]+.*Safari\//.test(ua)) return 'mac-safari';
  return 'computer-other';
}

/** A phone or tablet, where the home screen is the point. */
export const onPhone = (platform: InstallPlatform): boolean =>
  platform.startsWith('iphone') || platform.startsWith('android') || platform === 'in-app';

/** This browser's own description of itself. */
export function thisDevice(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'computer-other';
  return installPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
  });
}
