import { test, expect } from './support/test'
import type { Page } from '@playwright/test'
import { setupRideMocks } from './fixtures/ride-index'

const viewer = (page: Page) =>
  page.getByRole('dialog', { name: 'Tour du Finistère en 3D' })

// Opens the 3D view of the first ride from the side panel. Tiles are blocked:
// the viewer must work (route, flyover, controls) even when they fail to load.
async function openViewer(page: Page) {
  await setupRideMocks(page)
  await page.route(/data\.geopf\.fr|elevation-tiles-prod/, (route) => route.abort())
  await page.goto('/ride')
  await page.getByRole('button', { name: 'Ouvrir la liste des balades' }).click()
  await page
    .getByRole('button', { name: 'Voir en 3D', exact: true })
    .first()
    .click()
  await expect(viewer(page)).toBeVisible()
  await expect(
    viewer(page).getByRole('button', { name: 'Survoler' })
  ).toBeVisible({ timeout: 30_000 })
}

test.describe('3D ride viewer', () => {
  test('plays and pauses the flyover', async ({ page }) => {
    await openViewer(page)
    const position = viewer(page).getByText(/\d+,\d \/ \d+,\d km/)
    await expect(position).toHaveText(/\b0,0 \//)

    await viewer(page).getByRole('button', { name: 'Survoler' }).click()
    await expect(position).not.toHaveText(/\b0,0 \//)

    await viewer(page).getByRole('button', { name: 'Pause' }).click()
    const stopped = await position.innerText()
    await page.waitForTimeout(800)
    await expect(position).toHaveText(stopped)
  })

  test('switches between the aerial and street maps', async ({ page }) => {
    await openViewer(page)
    await viewer(page).getByRole('button', { name: 'Plan', exact: true }).click()
    await expect(
      viewer(page).getByRole('button', { name: 'Satellite' })
    ).toBeVisible()
  })

  test('colors the route by bends, and says when slopes are unavailable', async ({ page }) => {
    await openViewer(page)
    const colors = viewer(page).getByRole('group', { name: 'Couleur du tracé' })
    // Elevation tiles are blocked in openViewer
    await expect(viewer(page).getByText('Pente indisponible')).toBeVisible()
    await expect(colors.getByRole('button', { name: 'Pente' })).toBeDisabled()

    await colors.getByRole('button', { name: 'Virages' }).click()
    await expect(viewer(page).getByText('Très sinueux')).toBeVisible()
  })

  test('adjusts the relief', async ({ page }) => {
    await openViewer(page)
    await expect(viewer(page).getByText('Relief × 1,5')).toBeVisible()
    await viewer(page).getByRole('button', { name: 'Accentuer le relief' }).click()
    await expect(viewer(page).getByText('Relief × 2')).toBeVisible()
  })

  test('closes with the button', async ({ page }) => {
    await openViewer(page)
    await viewer(page).getByRole('button', { name: 'Fermer la vue 3D' }).click()
    await expect(viewer(page)).toHaveCount(0)
  })

  test('Escape closes it but keeps the map in full screen', async ({ page }) => {
    await setupRideMocks(page)
    await page.goto('/ride?ride=ride-visible')
    await page.locator('.map-container button:has(.i-lucide\\:maximize)').click()
    await expect(page.locator('.map-container')).toHaveClass(/is-fullscreen/)

    await page.locator('.leaflet-popup').getByText('Voir en 3D').click()
    await expect(viewer(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(viewer(page)).toHaveCount(0)
    await expect(page.locator('.map-container')).toHaveClass(/is-fullscreen/)
  })
})
