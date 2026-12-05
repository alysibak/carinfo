import type { CarSpecs } from '../types/car.types';

/** Commons' files and their resized copies (served from thumb.wikimedia.org). */
const COMMONS_FILE = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//;

/**
 * The photo's copies for the viewer, best first: 960 px wide (a standard
 * Wikimedia size), then the 500 px copy the car carries should the larger
 * fail (a photo smaller than 960 px has no larger copy). None for a photo
 * not on Commons.
 */
export function carPhotoSources(photo: CarSpecs['photo']): string[] {
  if (!photo || !COMMONS_FILE.test(photo.src)) return [];
  return photo.src.includes('/500px-')
    ? [photo.src.replace('/500px-', '/960px-'), photo.src]
    : [photo.src];
}

/** How wide the photo at the head of a car or model page is drawn. */
export const PAGE_PHOTO_SIZES = '(min-width: 1280px) 680px, (min-width: 1024px) 56vw, 100vw';

/**
 * The image attributes for a photo, which the page's <img> and its preload
 * share: a preload that differs in any of them is fetched twice.
 */
export function photoImageAttributes(
  photo: CarSpecs['photo'],
  sizes: string,
): { src: string; srcSet?: string; sizes?: string } | null {
  const [large, small] = carPhotoSources(photo);
  if (!large) return null;
  return small ? { src: small, srcSet: `${small} 500w, ${large} 960w`, sizes } : { src: large };
}
