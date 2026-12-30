import type { LngLatBoundsLike, Map as MapLibreMap, Marker, Popup } from 'maplibre-gl'
import { getMapPinSvg } from '~/utils/ride'
import type { LngLat } from '~/utils/rideFlyover'
import { toPixel } from '~/utils/rideProfile'

// Départs des balades sur la carte 3D. Trop proches à l'écran, ils sont
// regroupés dans une pastille qui en donne le nombre.

export interface IRidePin {
  id: string
  title: string
  color: string
  point: LngLat
}

const PIN_RADIUS = 44 // Distance en pixels sous laquelle deux départs se gênent
const MAX_PIN_ZOOM = 14

export const boundsOf = (points: LngLat[]): [LngLat, LngLat] => {
  const lngs = points.map((p) => p[0])
  const lats = points.map((p) => p[1])
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)]
  ]
}

/** Groupes de départs à un zoom donné ; un départ isolé forme un groupe d'un seul. */
export const clusterPins = <T extends { point: LngLat }>(pins: T[], zoom: number): T[][] => {
  // MapLibre compte en tuiles de 512 px : un zoom d'écart avec toPixel
  let rest = pins.map((pin) => ({ pin, ...toPixel(pin.point, zoom + 1) }))
  const groups: T[][] = []
  while (rest.length) {
    const { x, y } = rest[0]!
    const isNear = (p: { x: number; y: number }) => Math.hypot(p.x - x, p.y - y) < PIN_RADIUS
    groups.push(rest.filter(isNear).map((p) => p.pin))
    rest = rest.filter((p) => !isNear(p))
  }
  return groups
}

const createButton = (label: string, className: string, onClick: () => void) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.title = label
  button.setAttribute('aria-label', label)
  // Cachés pendant un survol, ils gêneraient la vue
  button.className = `cursor-pointer in-data-flying:hidden ${className}`
  button.addEventListener('click', (event) => {
    event.stopPropagation() // La carte derrière ne doit pas recevoir le clic
    onClick()
  })
  return button
}

/** Affiche les départs et les tient à jour quand on zoome. */
export const createRidePins = (
  maplibre: typeof import('maplibre-gl'),
  map: MapLibreMap,
  onSelect: (rideId: string) => void
) => {
  let pins: IRidePin[] = []
  let markers = new Map<string, Marker>()
  let chooser: Popup | null = null
  let level = NaN

  const createPin = (pin: IRidePin) => {
    const element = createButton(
      `Voir la balade « ${pin.title} »`,
      'size-9 drop-shadow-md [&_svg]:size-full',
      () => onSelect(pin.id)
    )
    // Couleur prise dans l'échelle des balades, jamais saisie par un utilisateur
    element.insertAdjacentHTML('beforeend', getMapPinSvg(pin.color))
    return new maplibre.Marker({ element, anchor: 'bottom' }).setLngLat(pin.point)
  }

  // Même départ pour plusieurs balades : zoomer ne les séparerait pas
  const openChooser = (group: IRidePin[]) => {
    const list = document.createElement('ul')
    list.className = 'flex max-h-60 flex-col gap-1 overflow-y-auto pr-4 text-sm'
    for (const pin of group) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'cursor-pointer text-left font-semibold hover:underline'
      button.textContent = pin.title
      button.addEventListener('click', () => {
        chooser?.remove()
        onSelect(pin.id)
      })
      const item = document.createElement('li')
      item.append(button)
      list.append(item)
    }
    chooser?.remove()
    chooser = new maplibre.Popup({ offset: 24, className: 'ride-chooser' })
      .setLngLat(group[0]!.point)
      .setDOMContent(list)
      .addTo(map)
  }

  const createGroup = (group: IRidePin[]) => {
    const element = createButton(
      `${group.length} balades ici`,
      'grid size-10 place-items-center rounded-full bg-(--ui-primary) text-sm font-bold text-white shadow-lg ring-4 ring-white/60',
      () => {
        if (clusterPins(group, MAX_PIN_ZOOM).length === 1) return openChooser(group)
        map.fitBounds(boundsOf(group.map((p) => p.point)) as LngLatBoundsLike, {
          padding: 120,
          pitch: map.getPitch(),
          bearing: map.getBearing(),
          maxZoom: MAX_PIN_ZOOM
        })
      }
    )
    element.append(String(group.length))
    const [[west, south], [east, north]] = boundsOf(group.map((p) => p.point))
    return new maplibre.Marker({ element }).setLngLat([(west + east) / 2, (south + north) / 2])
  }

  const draw = () => {
    level = Math.floor(map.getZoom() * 2) / 2
    const next = new Map<string, Marker>()
    for (const group of clusterPins(pins, level)) {
      const key = group.map((p) => `${p.id}${p.color}`).join()
      const marker =
        markers.get(key) ??
        (group.length === 1 ? createPin(group[0]!) : createGroup(group)).addTo(map)
      markers.delete(key)
      next.set(key, marker)
    }
    for (const marker of markers.values()) marker.remove()
    markers = next
  }

  map.on('zoom', () => {
    if (Math.floor(map.getZoom() * 2) / 2 !== level) draw()
  })

  return {
    show(newPins: IRidePin[]) {
      pins = newPins
      chooser?.remove()
      draw()
    }
  }
}
