const LOCAL_PHOTO = /^(\/images\/motorcycles\/.+)\.(png|jpe?g)$/i

/**
 * Lighter copy of a motorcycle photo: each PNG or JPEG in
 * public/images/motorcycles has a WebP beside it, 800 px wide at most.
 * Other addresses are returned as they are.
 */
export function motorcycleImage(url?: string) {
  return url?.replace(LOCAL_PHOTO, '$1.webp')
}

/**
 * For @error on an <img> that shows motorcycleImage(url): tries the original
 * once (a new photo may have no WebP yet), then hides the image.
 */
export function restoreMotorcycleImage(event: Event, original?: string) {
  const img = event.target as HTMLImageElement
  if (original && img.dataset.restored !== 'true') {
    img.dataset.restored = 'true'
    img.src = original
  } else {
    img.style.visibility = 'hidden'
  }
}
