import type { Ref } from 'vue'

interface IDrawEditorOptions {
  map: any
  LDraw: any
  drawnItems: any
  drawInstruction: Ref<string | null>
  disableEditing: () => boolean
  disableCreating: () => boolean
  disableDeleting: () => boolean
  /** Called with the drawn layers each time the user creates, edits or deletes a line. */
  onChange: (drawnItems: any) => void
}

const DRAW_BUTTON = '.leaflet-draw-draw-polyline'
const EDIT_BUTTON = '.leaflet-draw-edit-edit'
const REMOVE_BUTTON = '.leaflet-draw-edit-remove'

function setButtonDisabled(button: HTMLElement | null, disabled: boolean) {
  if (!button) return
  button.classList.toggle('leaflet-disabled', disabled)
  button.style.pointerEvents = disabled ? 'none' : ''
  button.style.opacity = disabled ? '0.4' : ''
  button.style.cursor = disabled ? 'not-allowed' : ''
}

// Our own instruction banner replaces the Leaflet-Draw tooltips.
function removeToolbarTitles() {
  document
    .querySelectorAll('.leaflet-draw-toolbar a')
    .forEach((el) => el.removeAttribute('title'))
}

/**
 * Leaflet-Draw toolbar to draw one ride line: create, edit and delete, one mode
 * at a time, with French instructions in `drawInstruction`. Call it on the
 * client once the map exists.
 */
export function useRideDrawEditor(options: IDrawEditorOptions) {
  const { map, LDraw, drawnItems, drawInstruction, onChange } = options

  const drawControl = new LDraw.Control.Draw({
    edit: {
      featureGroup: drawnItems,
      poly: { allowIntersection: false }
    },
    draw: {
      polyline: {
        shapeOptions: { color: '#3B82F6', weight: 4 },
        finishOn: 'dblclick',
        repeatMode: true
      },
      polygon: false,
      circle: false,
      marker: false,
      circlemarker: false,
      rectangle: false
    }
  })
  map.addControl(drawControl)

  const drawButton = (): HTMLElement | null =>
    drawControl._toolbars.draw._toolbarContainer.querySelector(DRAW_BUTTON)
  const editButton = (selector: string): HTMLElement | null =>
    drawControl._toolbars.edit._toolbarContainer.querySelector(selector)
  const hasLine = () => drawnItems.getLayers().length > 0

  // The timeout lets Leaflet-Draw finish rendering its toolbar first.
  watch(options.disableEditing, (disabled) => {
    setTimeout(() => setButtonDisabled(editButton(EDIT_BUTTON), disabled), 100)
  })
  watch(options.disableDeleting, (disabled) => {
    setTimeout(() => setButtonDisabled(editButton(REMOVE_BUTTON), disabled), 100)
  })
  watch(options.disableCreating, (disabled) => {
    setTimeout(() => {
      // Only one line per ride: keep "draw" off while a line exists.
      if (disabled || !hasLine()) setButtonDisabled(drawButton(), disabled)
    }, 100)
  })

  const drawContainer = document.querySelector('.leaflet-draw')
  if (drawContainer) {
    drawContainer.querySelectorAll('a').forEach((el) => el.removeAttribute('title'))
    new MutationObserver(() => {
      drawContainer
        .querySelectorAll('a[title]')
        .forEach((el) => el.removeAttribute('title'))
    }).observe(drawContainer, {
      attributes: true,
      subtree: true,
      attributeFilter: ['title']
    })
  }

  const events = LDraw.Draw.Event

  // Starting one mode stops the other, so draw and edit never run together.
  map.on(events.DRAWSTART, () => {
    drawControl._toolbars.edit._activeMode?.handler.disable()
    drawInstruction.value = 'Cliquez sur la carte pour commencer votre tracé'
    removeToolbarTitles()
  })
  map.on(events.EDITSTART, () => {
    drawControl._toolbars.draw._activeMode?.handler.disable()
    drawInstruction.value = 'Déplacez les points pour modifier le tracé'
    removeToolbarTitles()
  })
  map.on(events.DELETESTART, () => {
    drawInstruction.value = 'Cliquez sur un tracé pour le supprimer'
    removeToolbarTitles()
  })
  for (const stop of [events.DRAWSTOP, events.EDITSTOP, events.DELETESTOP]) {
    map.on(stop, () => {
      drawInstruction.value = null
    })
  }

  map.on(events.CREATED, (e: any) => {
    drawnItems.addLayer(e.layer)
    onChange(drawnItems)
    setButtonDisabled(drawButton(), true)
  })
  map.on(events.EDITED, () => {
    onChange(drawnItems)
    drawControl._toolbars.edit._activeMode?.handler.disable()
  })
  map.on(events.DELETED, () => {
    onChange(drawnItems)
    if (!hasLine()) setButtonDisabled(drawButton(), false)
  })
}
