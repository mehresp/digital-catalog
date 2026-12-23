export interface CatalogInstagramConfig {
  enabled: boolean;
  username: string;
  displayHandle: string;
  url: string;
  avatarSrc: string;
  badgeLabel: string;
  invitationText: string;
  ctaLabel: string;
}

export const CATALOG_INSTAGRAM_CONFIG: CatalogInstagramConfig = {
  enabled: true,
  username: 'Asemandsl',
  displayHandle: '@asemandsl',
  url: 'https://www.instagram.com/asemandsl/',
  avatarSrc: '/images/instagram-asemandsl.webp',
  badgeLabel: 'صفحه رسمی اینستاگرام',
  invitationText:
    'برای مشاهده تازه‌ترین معرفی محصولات، آموزش‌ها و اخبار رسمی ما، صفحه اینستاگرام را دنبال کنید.',
  ctaLabel: 'مشاهده صفحه در اینستاگرام',
};

export function isValidInstagramUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'instagram.com' && host !== 'www.instagram.com') {
    return false;
  }

  const firstSegment = parsed.pathname.split('/').find((part) => part.trim().length > 0);
  return Boolean(firstSegment);
}

export function getActiveInstagramConfig(
  config: CatalogInstagramConfig = CATALOG_INSTAGRAM_CONFIG,
): CatalogInstagramConfig | null {
  if (!config.enabled || !isValidInstagramUrl(config.url)) {
    return null;
  }
  return config;
}
