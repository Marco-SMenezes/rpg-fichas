import { expect, test, type Page } from '@playwright/test'
import { abrirAjustes, EU, ligarNuvem, vigiarErros } from './nuvem-simulada'

type Cidade = { pecas: { interior?: string; semTeto?: boolean }[] }

async function tocar(page: Page, x: number, y: number) {
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await tela.click({ position: { x: q.width * x, y: q.height * y } })
}

test('a casa ganha um interior, o mestre entra nele e tira o teto', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  const cidade = () => (nuvem.tabela('mapas')[0] as { dados: Cidade }).dados
  await tocar(page, 0.5, 0.5)
  await expect.poll(() => cidade().pecas.length).toBe(1)

  // Casa recém-posta não tem interior, só quando o mestre pede.
  expect(nuvem.tabela('mapas')).toHaveLength(1)
  await page.getByRole('button', { name: 'Criar interior' }).click()
  await page.getByRole('button', { name: 'Cômodos e móveis' }).click()
  await expect.poll(() => cidade().pecas[0]!.interior).toBeTruthy()
  expect(nuvem.tabela('mapas')).toHaveLength(2)

  const teto = page.getByRole('button', { name: 'Sem teto' })
  await teto.click()
  await expect(teto).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.cidade__interior')).toHaveCount(1)
  await expect.poll(() => cidade().pecas[0]!.semTeto).toBe(true)

  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('region', { name: 'Editor do mapa Casa · Cidade 1' })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar aos mapas' }).click()
  // Volta para a cidade, com a casa como ficou.
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  await expect(page.locator('.cidade__interior')).toHaveCount(1)
  expect(cidade().pecas[0]!.interior).toBeTruthy()

  // Na lista, o interior não aparece solto.
  await page.getByRole('link', { name: 'Voltar aos mapas' }).click()
  await expect(page.getByRole('link', { name: /Cidade 1/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Casa ·/ })).toHaveCount(0)

  await page.getByRole('link', { name: /Cidade 1/ }).click()
  await abrirAjustes(page)
  await page.getByLabel('Os jogadores podem ver este mapa').check()
  await expect.poll(() => (nuvem.tabela('regioes_dos_jogadores')[0] as { dados: { interiores?: object } } | undefined)?.dados.interiores).toBeTruthy()
  expect(erros).toEqual([])
})
