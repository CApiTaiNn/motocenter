import { test, expect } from './support/test'
import { blockUnmockedApi, visitViaSpa } from './support/mock'
import { mockHomeApi, motorcycles, rides } from './fixtures/home'

// UI tests for app/pages/index.vue (route '/'). blockUnmockedApi is registered
// first as a safety net; mockHomeApi's specific regexes are registered after it
// and therefore win.
//
// SSR note: the motorcycle list loads during SSR (useAsyncData), which
// page.route cannot intercept on a direct goto. We reach the page through
// visitViaSpa(), a client-side navigation where the mocks apply.

test.describe('home page (/)', () => {
  test.beforeEach(async ({ page }) => {
    await blockUnmockedApi(page)
    await mockHomeApi(page)
  })

  // --- Hero section -------------------------------------------------------

  test('hero "Comparer deux motos" button links to /comparo', async ({ page }) => {
    await visitViaSpa(page, '/')
    // The same label closes the page: the hero's is the first.
    await page.getByRole('link', { name: 'Comparer deux motos', exact: true }).first().click()
    await expect(page).toHaveURL('/comparo')
  })

  test('hero "Se connecter" button opens the connexion modal', async ({
    page
  }) => {
    await visitViaSpa(page, '/')
    // The modal is closed initially: its "Se connecter" submit button is hidden.
    await page.getByRole('button', { name: 'Se connecter' }).click()
    // ConnexionForm renders an <h3>Se connecter</h3> inside the opened UModal.
    await expect(
      page.getByRole('heading', { name: 'Se connecter', level: 3 })
    ).toBeVisible()
    // And the email field of the login form becomes visible.
    await expect(page.getByLabel('E-mail')).toBeVisible()
  })

  // --- DuelScene ----------------------------------------------------------

  test('DuelScene "Comparer deux autres motos" links to /comparo', async ({
    page
  }) => {
    await visitViaSpa(page, '/')
    await page
      .getByRole('link', { name: 'Comparer deux autres motos' })
      .click()
    await expect(page).toHaveURL('/comparo')
  })

  // --- RideSection --------------------------------------------------------

  test('RideSection ride teaser card navigates to /ride focused on that ride', async ({
    page
  }) => {
    await visitViaSpa(page, '/')
    // The front card's name starts with the ride title; clicking it calls
    // navigateTo({ path: '/ride', query: { ride: <id>, scroll: 'true' } }).
    // The "^" skips the rotation dot, named "Afficher la balade <title>".
    await page
      .getByRole('button', { name: new RegExp(`^${rides[0]!.title}`) })
      .click()
    await expect(page).toHaveURL(
      `/ride?ride=${rides[0]!._id}&scroll=true`
    )
  })

  test('RideSection card flies over its ride on the 3D map', async ({ page }) => {
    await visitViaSpa(page, '/')
    // /ride cleans its address right after reading it, so catch the navigation.
    await Promise.all([
      page.waitForURL(`/ride?ride=${rides[0]!._id}&scroll=true&fly=true`),
      page.getByRole('button', { name: 'Survoler en 3D', exact: true }).click()
    ])
  })

  test('RideSection "Voir la carte" button links to /ride', async ({
    page
  }) => {
    await visitViaSpa(page, '/')
    await page.getByRole('link', { name: 'Voir la carte' }).click()
    await expect(page).toHaveURL('/ride')
  })

  test('RideSection dots bring the chosen ride to the front', async ({
    page
  }) => {
    await visitViaSpa(page, '/')
    const dot = page.getByRole('button', {
      name: `Afficher la balade ${rides[1]!.title}`
    })
    await dot.click()
    await expect(dot).toHaveAttribute('aria-current', 'true')
    // Back cards are inert, so only the front card is a reachable button.
    await expect(
      page.getByRole('button', { name: new RegExp(`^${rides[1]!.title}`) })
    ).toBeVisible()
  })

  // --- ForumSection -------------------------------------------------------

  test('ForumSection "Voir le forum" button links to /forum', async ({
    page
  }) => {
    await visitViaSpa(page, '/')
    await page.getByRole('link', { name: 'Voir le forum' }).click()
    await expect(page).toHaveURL('/forum')
  })

  // --- LineupStrip ---------------------------------------------------------

  test('line-up card navigates to its motorcycle detail page', async ({
    page
  }) => {
    await visitViaSpa(page, '/')
    // Each card of the line-up is one link to the bike's page.
    await page.locator(`a[href="/motorcycle/${motorcycles[0]!._id}"]`).last().click()
    await expect(page).toHaveURL(`/motorcycle/${motorcycles[0]!._id}`)
  })
})
