import type { CSSProperties } from 'react';

/** Default Venky login backdrop class (CSS fallback when no image is used). */
export const DEFAULT_LOGIN_BACKGROUND_CLASS = 'login-backdrop';

/** Default Venky login wallpaper (stylized V on dark). Pass `null` to use CSS-only. */
export const DEFAULT_LOGIN_BACKGROUND_IMAGE_URL = '/images/bg.jpeg';

export function getLoginPageBackgroundClass(backgroundImageUrl?: string | null, backgroundClassName?: string): string {
  if (backgroundImageUrl) {
    return ['bg-login-backdrop bg-center bg-cover bg-no-repeat', backgroundClassName].filter(Boolean).join(' ');
  }
  if (backgroundClassName) {
    return backgroundClassName;
  }
  return DEFAULT_LOGIN_BACKGROUND_CLASS;
}

export function getLoginPageBackgroundStyle(backgroundImageUrl?: string | null): CSSProperties | undefined {
  if (!backgroundImageUrl) {
    return undefined;
  }
  return { backgroundImage: `url('${backgroundImageUrl}')` };
}
