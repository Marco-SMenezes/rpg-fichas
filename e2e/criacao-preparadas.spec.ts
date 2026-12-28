import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'

const proximo = (page: Page) => page.getByRole('button', { name: 'Próximo' }).click()
const titulo = (page: Page) => page.locator('h1')
const contagem = (page: Page) => page.locator('.magias__contagem')

test.beforeEach(async ({ page }) => {
  await ligarNuvem(page, { logado: false })
})

test('mago escolhe o grimório num passo e as preparadas no seguinte', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('#/novo')
  await page.getByLabel('Nome do personagem').fill('Ilda')
  await proximo(page)
  await page.getByRole('radio', { name: /^Humano \+1/ }).check()
  await proximo(page)
  await page.getByRole('radio', { name: /^Mago/ }).check()
  await proximo(page)
  await page.getByRole('radio', { name: /^Soldado/ }).check()
  await page
    .getByRole('group', { name: 'Um tipo de kit de jogo' })
    .getByRole('radio', { name: /^Conjunto de dados/ })
    .check()
  await page.getByLabel('Idioma 1').selectOption({ label: 'Anão' })
  await proximo(page)
  await proximo(page)
  await page.getByRole('checkbox', { name: 'Arcanismo' }).check()
  await page.getByRole('checkbox', { name: 'História' }).check()
  await proximo(page)

  await expect(titulo(page)).toHaveText('Magias')
  await page.getByRole('checkbox', { name: 'Escolher Mísseis Mágicos' }).check()
  await page.getByRole('checkbox', { name: 'Escolher Sono' }).check()
  await expect(contagem(page)).toContainText('Grimório 2/6')
  await expect(contagem(page)).not.toContainText('Preparadas')
  // O filtro "Escolhidas" mostra só o que foi marcado, de qualquer nível.
  await page.getByRole('button', { name: 'Escolhidas' }).click()
  await expect(page.getByRole('checkbox', { name: /^Escolher / })).toHaveCount(2)
  await page.getByRole('button', { name: 'Todos' }).click()
  await proximo(page)

  await expect(titulo(page)).toHaveText('Preparadas')
  const sono = page.getByRole('checkbox', { name: 'Preparar Sono' })
  await expect(sono).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: /^Preparar / })).toHaveCount(2)
  await sono.check()
  await expect(contagem(page)).toContainText('Preparadas 1/')
  await proximo(page)
  await proximo(page)
  await proximo(page)
  await page.getByRole('button', { name: 'Criar personagem' }).click()

  await expect(page).toHaveURL(/#\/p\//)
  const salvos = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1') ?? '[]'))
  const preparadas = Object.fromEntries(salvos[0].magias.map((m: { id: string; preparada: boolean }) => [m.id, m.preparada]))
  expect(preparadas).toEqual({ 'misseis-magicos': false, sono: true })
  expect(erros).toEqual([])
})
