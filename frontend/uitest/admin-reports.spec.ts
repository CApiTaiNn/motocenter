import { test, expect } from './support/test'
import type { Page } from '@playwright/test'
import { blockUnmockedApi, json, visitViaSpa } from './support/mock'
import { adminUser, mt07Detail } from './fixtures/admin-listMoto'
import type { IOwnerReport } from '../app/types/ownerReport'

const author = { _id: 'u1', pseudo: 'ridergirl', image: '' }
const reports: IOwnerReport[] = [
  {
    _id: 'r-listed',
    motorcycle: mt07Detail,
    user: author,
    consumption: 4.8,
    pros: 'Agile',
    status: 'pending',
    createdAt: '2026-12-01T10:00:00.000Z'
  },
  {
    _id: 'r-unlisted',
    requestedModel: 'Voge 525',
    user: author,
    maintenanceCost: 300,
    status: 'pending',
    createdAt: '2026-12-02T10:00:00.000Z'
  }
]

async function setup(page: Page) {
  const patches: { id: string; body: unknown }[] = []
  await blockUnmockedApi(page)
  await page.route('**/api/v1/users/account*', (route) =>
    json(route, { users: adminUser })
  )
  await page.route('**/api/v1/motorcycles?*', (route) =>
    json(route, { motorcycles: [mt07Detail] })
  )
  await page.route('**/api/v1/owner-reports?*', (route) => {
    const filter = new URL(route.request().url()).searchParams.get('filter')!
    const { status } = JSON.parse(filter)
    return json(route, { reports: reports.filter((r) => r.status === status) })
  })
  await page.route('**/api/v1/owner-reports/*', (route) => {
    patches.push({
      id: route.request().url().split('/').pop()!,
      body: route.request().postDataJSON()
    })
    return route.fulfill({ status: 204 })
  })
  await visitViaSpa(page, '/admin/reports')
  return patches
}

const card = (page: Page, text: string) =>
  page.locator('main li').filter({ hasText: text })

test.describe('admin/reports', () => {
  test('publishes and rejects pending reports', async ({ page }) => {
    const patches = await setup(page)
    await card(page, 'MT-07').getByRole('button', { name: 'Publier' }).click()
    await expect(card(page, 'MT-07')).toHaveCount(0)

    await card(page, 'Voge 525').getByRole('button', { name: 'Refuser' }).click()
    await expect(page.getByText('Aucun retour ici')).toBeVisible()
    expect(patches).toEqual([
      { id: 'r-listed', body: { status: 'approved' } },
      { id: 'r-unlisted', body: { status: 'rejected' } }
    ])
  })

  test('a model missing from the site must be linked first', async ({ page }) => {
    const patches = await setup(page)
    const unlisted = card(page, 'Voge 525')
    await expect(unlisted.getByRole('button', { name: 'Publier' })).toBeDisabled()

    await unlisted.getByRole('button', { name: 'Associer' }).click()
    await page.getByRole('option', { name: 'Yamaha MT-07 (2022)' }).click()
    await unlisted.getByRole('button', { name: 'Publier' }).click()
    await expect(unlisted).toHaveCount(0)
    expect(patches).toEqual([
      { id: 'r-unlisted', body: { status: 'approved', motorcycle: 'm-mt07' } }
    ])
  })
})
