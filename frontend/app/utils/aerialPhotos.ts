import type { AddProtocolAction } from 'maplibre-gl'

// Photos aériennes de l'IGN. Au large, les zooms fins n'ont pas de photo et
// renvoient du blanc : on le remplace par la photo moins fine, qui couvre la mer.

/** Préfixe des adresses de photos, à déclarer à MapLibre avec addProtocol. */
export const IGN_PHOTOS = 'ign-photos'

const PHOTO_SIZE = 256
const COARSE_ZOOM = 12 // Dernier zoom sans blanc
const MIN_WHITE_EDGE = 8 // En pixels : plus court, c'est un toit ou de la neige
const WHITE = 255
const NEAR_WHITE = 248 // Le JPEG salit un peu le blanc au bord des photos
const JPEG_BLOCK = 8 // ... et toute la case de 8 pixels où il se trouve

const photoUrl = (z: number, x: number, y: number) =>
  'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0' +
  '&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg' +
  `&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`

const loadPhoto = async (z: number, x: number, y: number, signal: AbortSignal) => {
  const response = await fetch(photoUrl(z, x, y), { signal })
  if (!response.ok) {
    // MapLibre lit le statut : une photo qui n'existe pas (404) n'est pas une panne
    const { status } = response
    throw Object.assign(new Error(`Photo ${z}/${x}/${y} : erreur ${status}`), { status })
  }
  return createImageBitmap(await response.blob())
}

/** Photo moins fine qui couvre une photo fine, et le carré à y découper. */
export const coarseArea = (z: number, x: number, y: number) => {
  const scale = 2 ** (z - COARSE_ZOOM)
  const size = PHOTO_SIZE / scale
  return {
    x: Math.floor(x / scale),
    y: Math.floor(y / scale),
    left: (x % scale) * size,
    top: (y % scale) * size,
    size
  }
}

const isWhite = (pixels: Uint8ClampedArray, i: number, min: number) =>
  pixels[i]! >= min && pixels[i + 1]! >= min && pixels[i + 2]! >= min

/** Vrai si du blanc pur longe un bord : une zone sans photo commence ici. */
export const hasWhiteEdge = (pixels: Uint8ClampedArray, width: number): boolean => {
  const last = width - 1
  // Premier pixel de chaque bord, et écart entre deux de ses pixels
  const edges = [
    [0, 1],
    [last * width, 1],
    [0, width],
    [last, width]
  ] as const
  return edges.some(([start, step]) => {
    let length = 0
    for (let n = 0; n < width && length < MIN_WHITE_EDGE; n++)
      length = isWhite(pixels, (start + n * step) * 4, WHITE) ? length + 1 : 0
    return length === MIN_WHITE_EDGE
  })
}

/**
 * Rend transparentes les cases de l'image qui contiennent du blanc, et leurs
 * voisines : le blanc y déborde parfois d'une fraction de pixel, invisible ici.
 */
export const clearWhite = (pixels: Uint8ClampedArray, width: number) => {
  const blockOf = (i: number) => {
    const column = (i / 4) % width
    const row = Math.floor(i / 4 / width)
    return Math.floor(row / JPEG_BLOCK) * width + Math.floor(column / JPEG_BLOCK)
  }
  const whiteBlocks = new Set<number>()
  for (let i = 0; i < pixels.length; i += 4)
    if (isWhite(pixels, i, NEAR_WHITE)) whiteBlocks.add(blockOf(i))

  const cleared = new Set<number>()
  for (const block of whiteBlocks)
    for (const row of [-width, 0, width])
      for (const column of [-1, 0, 1]) cleared.add(block + row + column)
  for (let i = 0; i < pixels.length; i += 4)
    if (cleared.has(blockOf(i))) pixels[i + 3] = 0
}

// Un seul canvas pour toutes les photos : il ne sert jamais à cheval sur un await
let context: CanvasRenderingContext2D | null = null
const getContext = () => {
  if (context) return context
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PHOTO_SIZE
  context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas indisponible')
  return context
}

const readPixels = (photo: ImageBitmap) => {
  const view = getContext()
  view.globalCompositeOperation = 'copy'
  view.drawImage(photo, 0, 0)
  return view.getImageData(0, 0, PHOTO_SIZE, PHOTO_SIZE)
}

/** Charge une photo pour MapLibre, sans zone blanche. */
export const loadAerialPhoto: AddProtocolAction = async ({ url }, { signal }) => {
  const [z, x, y] = url.slice(`${IGN_PHOTOS}://`.length).split('/').map(Number) as [
    number,
    number,
    number
  ]
  const photo = await loadPhoto(z, x, y, signal)
  if (z <= COARSE_ZOOM) return { data: photo }
  const image = readPixels(photo)
  if (!hasWhiteEdge(image.data, PHOTO_SIZE)) return { data: photo }

  const area = coarseArea(z, x, y)
  const coarse = await loadPhoto(COARSE_ZOOM, area.x, area.y, signal)
  clearWhite(image.data, PHOTO_SIZE)
  const view = getContext()
  view.putImageData(image, 0, 0)
  view.globalCompositeOperation = 'destination-over'
  view.drawImage(
    coarse,
    area.left,
    area.top,
    area.size,
    area.size,
    0,
    0,
    PHOTO_SIZE,
    PHOTO_SIZE
  )
  return { data: await createImageBitmap(view.canvas) }
}
