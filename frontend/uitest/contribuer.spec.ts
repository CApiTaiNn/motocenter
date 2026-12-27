import { test, expect } from './support/test'
import type { Page } from '@playwright/test'
import { blockUnmockedApi, json, visitViaSpa } from './support/mock'
import { loggedInUser, motorcycle } from './fixtures/motorcycle-id'
import type { IUser } from '../app/types/users'

interface SetupOptions {
  user?: IUser | null
  mine?: object | null
  path?: string
  status?: number
}

// Returns the bodies posted to the API.
async function setup(page: Page, opts: SetupOptions = {}) {
  const { user = loggedInUser, mine = null, path = '/contribuer', status = 201 } = opts
  const sent: unknown[] = []
  await blockUnmockedApi(page)
  await page.route('**/api/v1/users/account*', (route) =>
    user ? json(route, { users: user }) : json(route, {}, 401)
  )
  await page.route('**/api/v1/motorcycles?*', (route) =>
    json(route, { motorcycles: [motorcycle] })
  )
  await page.route('**/api/v1/owner-reports/mine/*', (route) =>
    json(route, { report: mine })
  )
  await page.route('**/api/v1/owner-reports', (route) => {
    sent.push(route.request().postDataJSON())
    return json(route, { _id: 'r1' }, status)
  })
  await visitViaSpa(page, path)
  return sent
}

const send = (page: Page) =>
  page.getByRole('button', { name: 'Envoyer mon retour' }).click()

test.describe('/contribuer', () => {
  test('sends the figures of a listed motorcycle', async ({ page }) => {
    const sent = await setup(page)
    await page.getByRole('button', { name: 'Votre moto' }).click()
    await page.getByRole('option', { name: 'Yamaha MT-09 (2021)' }).click()
    // The menu keeps the focus until it has closed
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await page.getByLabel('Conso réelle').fill('5.4')
    await page.getByLabel('Points forts').fill('  Très joueuse ')
    await send(page)

    await expect(page.getByText('Merci pour votre retour !')).toBeVisible()
    expect(sent).toEqual([
      { motorcycle: motorcycle._id, consumption: 5.4, pros: 'Très joueuse' }
    ])
  })

  test('sends a motorcycle missing from the list', async ({ page }) => {
    const sent = await setup(page)
    await page.getByLabel("Ma moto n'est pas dans la liste").click()
    await page.getByLabel('Marque, modèle et année').fill('Voge 525 DSX')
    await page.getByLabel('Entretien').fill('300')
    await send(page)

    await expect(page.getByText('Merci pour votre retour !')).toBeVisible()
    expect(sent).toEqual([{ requestedModel: 'Voge 525 DSX', maintenanceCost: 300 }])
  })

  test('explains what is missing or implausible', async ({ page }) => {
    const sent = await setup(page)
    await send(page)
    await expect(page.getByText('Choisissez votre moto').last()).toBeVisible()

    await page.getByLabel("Ma moto n'est pas dans la liste").click()
    await page.getByLabel('Marque, modèle et année').fill('Voge 525')
    await send(page)
    await expect(
      page.getByText('Renseignez au moins une donnée ou un avis')
    ).toBeVisible()

    await page.getByLabel('Conso réelle').fill('48')
    await send(page)
    await expect(page.getByText('Entre 1 et 25 L/100 km')).toBeVisible()
    expect(sent).toEqual([])
  })

  test('prefills the report already sent, from the motorcycle link', async ({ page }) => {
    await setup(page, {
      path: `/contribuer?moto=${motorcycle._id}`,
      mine: { consumption: 5.1, pros: 'Agile' }
    })
    await expect(page.getByText('Vous avez déjà envoyé un retour')).toBeVisible()
    await expect(page.getByLabel('Conso réelle')).toHaveValue('5.1')
    await expect(page.getByLabel('Points forts')).toHaveValue('Agile')
  })

  test('asks a visitor to log in and keeps what they typed', async ({ page }) => {
    const sent = await setup(page, {
      user: null,
      path: `/contribuer?moto=${motorcycle._id}`
    })
    await page.getByLabel('Conso réelle').fill('5')
    await page.getByRole('button', { name: 'Se connecter et envoyer' }).click()

    await expect(page.getByRole('dialog').getByLabel(/mail/i)).toBeVisible()
    expect(sent).toEqual([])
    await expect(page.locator('input[name="consumption"]')).toHaveValue('5')
  })

  test('keeps the form when sending fails', async ({ page }) => {
    await setup(page, { status: 500, path: `/contribuer?moto=${motorcycle._id}` })
    await page.getByLabel('Conso réelle').fill('5')
    await send(page)
    await expect(page.getByText("Votre retour n'a pas été envoyé").first()).toBeVisible()
    await expect(page.getByLabel('Conso réelle')).toHaveValue('5')
  })
})
