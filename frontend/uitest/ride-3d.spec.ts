import { test, expect } from './support/test'
import type { Page } from '@playwright/test'
import { setupRideMocks } from './fixtures/ride-index'

const panel = (page: Page) =>
  page.getByRole('region', { name: 'Balade Tour du Finistère' })
const mapButton = (page: Page, name: string) =>
  page.locator('.map-container').getByRole('button', { name, exact: true })
const position = (page: Page) => panel(page).getByText(/\d+,\d \/ \d+,\d km/)

// Opens the ride page and waits for its 3D map, which is slow to start without
// a graphics card (CI). setupRideMocks blocks the map images and elevations.
async function openMap(page: Page, query = '') {
  await setupRideMocks(page)
  await page.goto(`/ride${query}`)
  await expect(page.getByText('Chargement de la carte...')).toHaveCount(0, {
    timeout: 30_000
  })
}

test.describe('3D ride map', () => {
  test('opens a group of starts, then the ride of a start', async ({ page }) => {
    await openMap(page)
    await mapButton(page, '2 balades ici').click()
    await mapButton(page, 'Voir la balade « Tour du Finistère »').click()
    await expect(panel(page)).toBeVisible()
    await expect(panel(page).getByText('Brest → Quimper · 40 km · 1 h 0 min')).toBeVisible()

    await mapButton(page, 'Fermer la balade').click()
    await expect(panel(page)).toHaveCount(0)
  })

  test('plays and pauses the flyover', async ({ page }) => {
    await openMap(page, '?ride=ride-visible')
    await expect(position(page)).toHaveText(/^0,0 \//)

    await mapButton(page, 'Survoler').click()
    await expect(position(page)).not.toHaveText(/^0,0 \//)

    await mapButton(page, 'Pause').click()
    const stopped = await position(page).innerText()
    await page.waitForTimeout(800)
    await expect(position(page)).toHaveText(stopped)
  })

  test('flies over a ride straight from the list', async ({ page }) => {
    await openMap(page)
    await mapButton(page, 'Ouvrir la liste des balades').click()
    await mapButton(page, 'Survoler en 3D').first().click()
    await expect(panel(page)).toBeVisible()
    await expect(mapButton(page, 'Pause')).toBeVisible()
  })

  test('flies over a ride straight from a link, and cleans the address', async ({ page }) => {
    await openMap(page, '?ride=ride-visible&scroll=true&fly=true')
    await expect(mapButton(page, 'Pause')).toBeVisible()
    await expect(page).toHaveURL('/ride')
  })

  test('colors the route by bends, and says when slopes are unavailable', async ({ page }) => {
    await openMap(page, '?ride=ride-visible')
    const colors = panel(page).getByRole('group', { name: 'Couleur du tracé' })
    await expect(panel(page).getByText('Pente indisponible')).toBeVisible()
    await expect(colors.getByRole('button', { name: 'Pente' })).toBeDisabled()

    await colors.getByRole('button', { name: 'Virages' }).click()
    await expect(panel(page).getByText('Très sinueux')).toBeVisible()
  })

  test('switches to 2D and remembers it', async ({ page }) => {
    await openMap(page)
    await mapButton(page, 'Passer la carte en 2D').click()
    await expect(mapButton(page, 'Passer la carte en 3D')).toBeVisible()

    await page.reload()
    await expect(mapButton(page, 'Passer la carte en 3D')).toBeVisible({ timeout: 30_000 })
  })

  test('Escape closes the ride first, then the full screen', async ({ page }) => {
    await openMap(page, '?ride=ride-visible')
    const container = page.locator('.map-container')
    await mapButton(page, 'Afficher la carte en plein écran').click()
    await expect(container).toHaveClass(/is-fullscreen/)

    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveCount(0)
    await expect(container).toHaveClass(/is-fullscreen/)

    await page.keyboard.press('Escape')
    await expect(container).not.toHaveClass(/is-fullscreen/)
  })

  test('without WebGL, says so and still lists the rides', async ({ page }) => {
    await page.addInitScript(() => {
      const { getContext } = HTMLCanvasElement.prototype
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        ...args: Parameters<typeof getContext>
      ) {
        return args[0].startsWith('webgl') ? null : getContext.apply(this, args)
      } as typeof getContext
    })
    await openMap(page)
    await expect(page.getByText("La carte 3D ne peut pas s'afficher")).toBeVisible()
    await mapButton(page, 'Ouvrir la liste des balades').click()
    await expect(page.locator('.sidebar').getByText('Rassemblement Bretagne')).toBeVisible()
  })
})
