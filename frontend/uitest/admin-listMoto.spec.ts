import { test, expect } from './support/test'
import {
  gotoAdminList,
  adminUser,
  motorcyclesList
} from './fixtures/admin-listMoto'

// Route: /admin/listMoto (layout: admin, middleware: auth -> admin only).
// See ./fixtures/admin-listMoto.ts for the SSR-guard workaround and mocks.

test.describe('admin/listMoto', () => {
  test('renders the mocked motorcycle rows in the table', async ({ page }) => {
    await gotoAdminList(page)

    await expect(page.getByRole('heading', { name: 'Liste des motos' })).toBeVisible()
    // Default page size is 10 -> first page shows 10 of the 12 fixtures.
    await expect(page.locator('tbody tr')).toHaveCount(10)
    await expect(page.getByRole('cell', { name: 'MT-07', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Yamaha', exact: true }).first()).toBeVisible()
  })

  test('search filters the rows by name / brand', async ({ page }) => {
    await gotoAdminList(page)

    await page.getByPlaceholder('Rechercher une moto...').fill('MT-07')

    await expect(page.getByRole('cell', { name: 'MT-07', exact: true })).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.getByRole('cell', { name: 'Panigale V4' })).toHaveCount(0)
  })

  test('"Ajouter" opens the create panel on the Moto tab', async ({ page }) => {
    await gotoAdminList(page)

    await expect(page.getByRole('heading', { name: 'Ajouter', exact: true })).toHaveCount(0)

    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()

    await expect(page.getByRole('heading', { name: 'Ajouter', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Moto' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeVisible()
  })

  test('the Marque tab adds a brand and goes back to the moto form', async ({ page }) => {
    await gotoAdminList(page)
    const post = page.waitForRequest(
      (req) => req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/brands')
    )

    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await page.getByRole('tab', { name: 'Marque' }).click()
    await expect(page.getByRole('heading', { name: /Marques existantes/ })).toBeVisible()

    await page.getByLabel('Nom').fill('Triumph')
    await page.getByPlaceholder("ou coller l'URL du logo").fill('https://example.com/triumph.png')
    await page.getByRole('button', { name: 'Ajouter la marque' }).click()

    expect((await post).postDataJSON()).toEqual({ name: 'Triumph', icon: 'https://example.com/triumph.png' })
    await expect(page.getByText('La marque Triumph a été ajoutée.', { exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Moto' })).toHaveAttribute('aria-selected', 'true')
  })

  test('the status filter keeps only the draft motos', async ({ page }) => {
    await gotoAdminList(page)

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Brouillons' }).click()

    // 4 of the 12 fixtures are not public.
    await expect(page.locator('tbody tr')).toHaveCount(motorcyclesList.filter((m) => !m.is_public).length)
    await expect(page.getByRole('cell', { name: 'MT-07', exact: true })).toHaveCount(0)
  })

  test('clicking a "Marque" header sorts the table ascending', async ({ page }) => {
    await gotoAdminList(page)

    await page.getByRole('button', { name: 'Marque' }).click()

    // Aprilia is first alphabetically -> top row after the ascending sort.
    await expect(page.locator('tbody tr').first()).toContainText('Aprilia')
  })

  test('clicking a row opens the edit panel prefilled with the moto', async ({ page }) => {
    await gotoAdminList(page)

    await page.getByRole('cell', { name: 'MT-07', exact: true }).click()

    await expect(page.getByRole('heading', { name: 'Modifier · MT-07' })).toBeVisible()
    // CardMoto refetches the full record; the "Modèle" field is prefilled.
    await expect(page.getByLabel('Modèle')).toHaveValue('MT-07')
  })

  test('closing the panel via the X button hides it', async ({ page }) => {
    await gotoAdminList(page)

    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Ajouter', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Fermer le panneau' }).click()

    await expect(page.getByRole('heading', { name: 'Ajouter', exact: true })).toHaveCount(0)
  })

  test('page-size select changes how many rows are shown', async ({ page }) => {
    await gotoAdminList(page)

    await expect(page.locator('tbody tr')).toHaveCount(10)

    // The page-size control is a USelect (role=combobox) whose trigger shows the
    // current value (10). Open it and pick 20.
    // The status filter is the first combobox; the page-size select is the last.
    await page.getByRole('combobox').last().click()
    await page.getByRole('option', { name: '20', exact: true }).click()

    // 20 >= the 12 fixtures -> all rows now fit on a single page.
    await expect(page.locator('tbody tr')).toHaveCount(motorcyclesList.length)
  })

  test('pagination navigates to the second page', async ({ page }) => {
    await gotoAdminList(page)

    await expect(page.locator('tbody tr')).toHaveCount(10)

    // UPagination renders its page buttons with aria-label "Page N".
    await page.getByRole('button', { name: 'Page 2' }).click()

    // 12 fixtures, page size 10 -> the second page holds the remaining 2.
    await expect(page.locator('tbody tr')).toHaveCount(2)
  })

  test('editing a moto sends a PUT and shows the success toast', async ({ page }) => {
    await gotoAdminList(page)

    const put = page.waitForRequest(
      (req) => req.method() === 'PUT' && /\/motorcycles\/m-mt07$/.test(new URL(req.url()).pathname)
    )

    await page.getByRole('cell', { name: 'MT-07', exact: true }).click()
    await expect(page.getByLabel('Modèle')).toHaveValue('MT-07')

    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await put
    await expect(page.getByText('Moto enregistrée', { exact: true })).toBeVisible()
    // Panel closes on success.
    await expect(page.getByRole('heading', { name: 'Modifier · MT-07' })).toHaveCount(0)
  })

  test('creating a moto sends a POST and shows the success toast', async ({ page }) => {
    await gotoAdminList(page)

    const post = page.waitForRequest(
      (req) => req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/motorcycles')
    )

    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()

    // Fill every required field so valibot lets the form submit.
    await page.getByRole('combobox', { name: 'Marque' }).fill('Yamaha')
    await page.getByRole('option', { name: 'Yamaha', exact: true }).click()
    await page.getByLabel('Modèle').fill('MT-09')
    await page.getByLabel('Catégorie').fill('roadster')
    await page.getByRole('option', { name: 'roadster', exact: true }).click()
    await page.getByLabel('Cylindrée (cm3)').fill('889')
    await page.getByLabel('Chevaux').fill('119')
    await page.getByLabel('Couple (N.m)').fill('93')
    await page.getByLabel('Poids (Kg)').fill('189')

    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await post
    await expect(page.getByText('Moto enregistrée', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Ajouter', exact: true })).toHaveCount(0)
  })

  test('submitting the create form empty shows validation errors (no POST)', async ({ page }) => {
    await gotoAdminList(page)

    let posted = false
    page.on('request', (req) => {
      if (req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/motorcycles')) {
        posted = true
      }
    })

    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByText('La marque est requise')).toBeVisible()
    await expect(page.getByText('Le modèle doit contenir au moins 3 caractères')).toBeVisible()
    expect(posted).toBe(false)
  })

  test('deleting a moto sends a DELETE and shows the success toast', async ({ page }) => {
    await gotoAdminList(page)

    const del = page.waitForRequest(
      (req) => req.method() === 'DELETE' && /\/motorcycles\/m-mt07$/.test(new URL(req.url()).pathname)
    )

    await page.getByRole('cell', { name: 'MT-07', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Modifier · MT-07' })).toBeVisible()

    // Deleting asks for a browser confirmation first.
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Supprimer la moto' }).click()

    await del
    await expect(page.getByText('La moto a bien été supprimée', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Modifier · MT-07' })).toHaveCount(0)
  })

  test('a non-admin user is redirected away from /admin/listMoto', async ({ page }) => {
    // Guard check: with a non-admin session the client-side middleware bounces
    // to '/', so the admin page never renders.
    const nonAdmin = { ...adminUser, isAdmin: false }
    await expect(gotoAdminList(page, { user: nonAdmin })).rejects.toThrow()
    await expect(page.getByPlaceholder('Rechercher une moto...')).toHaveCount(0)
  })
})
