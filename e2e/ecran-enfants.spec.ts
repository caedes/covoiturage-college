import { expect, test } from '@playwright/test'
import { resetEmulators, seedFixture } from './support/emulators'
import { MONDAY, signInAs } from './support/session'

test.beforeAll(async () => {
  await resetEmulators()
  seedFixture()
})

test("montre à Basile qui l'emmène le matin", async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await signInAs(page, 'basile@exemple.fr')

  await expect(page.getByRole('heading', { level: 1, name: 'Salut Basile !' })).toBeVisible()
  await expect(page.getByText("Aujourd'hui, lundi 5 octobre")).toBeVisible()

  const matin = page.getByRole('region', { name: 'Le matin' })
  await expect(matin).toContainText('7h40')
  await expect(matin).toContainText('Pas encore décidé')
})
