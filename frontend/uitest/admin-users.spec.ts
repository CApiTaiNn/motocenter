import type { Page, Route } from '@playwright/test'
import { test, expect } from './support/test'
import { API, json, blockUnmockedApi } from './support/mock'
import { adminUser } from './fixtures/admin-index'

// Route: /admin/users (layout: admin, middleware: auth -> admin only).
// Same SSR-guard workaround as admin-listMoto: boot on '/' then navigate client-side.

const rider = (id: string, over: Record<string, unknown> = {}) => ({
  _id: id,
  pseudo: `rider-${id}`,
  email: `${id}@moto.test`,
  firstname: 'Jo',
  lastname: id,
  isAdmin: false,
  emailVerified: true,
  createdAt: '2026-03-01T10:00:00.000Z',
  image: '',
  ...over
})

const users = [
  { ...adminUser, emailVerified: true, createdAt: '2025-01-01T10:00:00.000Z' },
  rider('alice', { pseudo: 'alice' }),
  rider('bob', { pseudo: 'bob', emailVerified: false }),
  rider('carl', { pseudo: 'carl', provider: 'google' }),
  // System account: hidden from the list.
  rider('system', { pseudo: 'Perforum', email: 'system@perforum.invalid' })
]

async function gotoAdminUsers(page: Page) {
  await blockUnmockedApi(page)
  await page.route(API, async (route: Route) => {
    const { pathname } = new URL(route.request().url())
    const method = route.request().method()
    if (pathname.endsWith('/users/account')) return json(route, { users: adminUser })
    if (pathname.endsWith('/users') && method === 'GET') return json(route, { users })
    if (/\/users\/[^/]+$/.test(pathname) && method === 'DELETE') return route.fulfill({ status: 204 })
    return route.fallback()
  })

  await page.goto('/')
  const start = Date.now()
  while (Date.now() - start < 15000) {
    await page.evaluate((target) => {
      if (location.pathname !== target) history.pushState({}, '', target)
      window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
    }, '/admin/users')
    const visible = await page
      .getByPlaceholder('Pseudo, nom ou e-mail...')
      .isVisible()
      .catch(() => false)
    if (visible) return
    await page.waitForTimeout(300)
  }
  throw new Error('admin users page did not render after client navigation')
}

test.describe('admin/users', () => {
  test('lists people but not the system accounts', async ({ page }) => {
    await gotoAdminUsers(page)

    await expect(page.locator('tbody tr')).toHaveCount(4)
    await expect(page.getByRole('cell', { name: 'alice@moto.test' })).toBeVisible()
    await expect(page.getByText('system@perforum.invalid')).toHaveCount(0)
  })

  test('search and status filter narrow the list', async ({ page }) => {
    await gotoAdminUsers(page)

    await page.getByPlaceholder('Pseudo, nom ou e-mail...').fill('ali')
    await expect(page.locator('tbody tr')).toHaveCount(1)

    await page.getByPlaceholder('Pseudo, nom ou e-mail...').fill('')
    await page.getByRole('combobox').click()
    await page.getByRole('option', { name: 'E-mail non vérifié' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.getByRole('cell', { name: 'bob@moto.test' })).toBeVisible()
  })

  test('deleting a rider asks for confirmation, then removes the row', async ({ page }) => {
    await gotoAdminUsers(page)
    const del = page.waitForRequest(
      (req) => req.method() === 'DELETE' && new URL(req.url()).pathname.endsWith('/users/alice')
    )

    await page.getByRole('cell', { name: 'alice@moto.test' }).click()
    await page.getByRole('button', { name: 'Supprimer le compte' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer', exact: true }).click()

    await del
    await expect(page.getByText('Le compte de alice a été supprimé.', { exact: true })).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(3)
  })

  test('an admin account has no delete button', async ({ page }) => {
    await gotoAdminUsers(page)

    await page.getByRole('cell', { name: adminUser.email }).click()
    await expect(page.getByText('Administrateur')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Supprimer le compte' })).toHaveCount(0)
  })
})
