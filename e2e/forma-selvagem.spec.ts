import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'

const druida = (nivel: number) => ({ ...guerreiro(nivel), classeId: 'druida', subclasseId: null, escolhasDeClasse: {} })

async function abrir(page: Page, nivel: number, estado = {}) {
  const f = druida(nivel)
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [{ ...f, estado: { ...f.estado, ...estado } }])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
}

const salvo = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0])

test('assume uma fera, sofre dano, volta ao normal e gasta um uso', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, 4)
  await page.getByRole('button', { name: 'Assumir uma forma' }).click()
  const janela = page.getByRole('dialog', { name: 'Escolher a fera' })
  await janela.locator('input[name="busca-fera"]').fill('lobo')
  await janela.getByRole('button', { name: /^Lobo ND/ }).click()
  await expect(page.getByText('ND 1/4').first()).toBeVisible()
  await expect(page.getByText(/seus ataques são os da fera/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Alabarda/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Sofrer 1 de dano' }).click()
  await expect(page.getByRole('status', { name: /Vida da fera 10 de 11/ })).toBeVisible()
  let p = await salvo(page)
  expect(p.estado.forma.nome).toBe('Lobo')
  expect(p.estado.recursosGastos['forma-selvagem']).toBe(1)
  await page.getByRole('button', { name: 'Voltar à forma normal' }).click()
  await expect(page.getByRole('button', { name: 'Assumir uma forma' })).toBeVisible()
  p = await salvo(page)
  expect(p.estado.forma).toBeNull()
  await expect(page.getByRole('button', { name: /Alabarda/ })).toBeVisible()
  expect(erros).toEqual([])
})

test('feras acima do ND ou com voo ficam bloqueadas', async ({ page }) => {
  await abrir(page, 2)
  await page.getByRole('button', { name: 'Assumir uma forma' }).click()
  const janela = page.getByRole('dialog', { name: 'Escolher a fera' })
  await janela.locator('input[name="busca-fera"]').fill('urso negro')
  await expect(janela.getByRole('button', { name: /Urso Negro/ })).toBeDisabled()
})

test('o dano que passa da fera volta para o druida', async ({ page }) => {
  await abrir(page, 4, {
    forma: {
      monstroId: 'x',
      nome: 'Lobo',
      nd: '1/4',
      ca: 13,
      pv: 3,
      pvMaximo: 11,
      deslocamento: '12 m',
      sentidos: '',
      atributos: { for: 12, des: 15, con: 12 },
      ataques: [],
      tracos: [],
    },
  })
  const antes = (await salvo(page)).estado.pvAtual
  await page.getByLabel('Quanto').fill('5')
  await page.getByRole('button', { name: 'Sofrer 5 de dano' }).click()
  await expect(page.getByRole('button', { name: 'Assumir uma forma' })).toBeVisible()
  const p = await salvo(page)
  expect(p.estado.forma).toBeNull()
  expect(p.estado.pvAtual).toBe(antes - 2)
})
