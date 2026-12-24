import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { guerreiro, guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const phb14 = JSON.parse(readFileSync(new URL('../src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

test('chamar uma criatura mostra a vida e os ataques dela, e dispensar a tira', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await page.addInitScript((dados) => localStorage.setItem('tomo:livro:phb14', JSON.stringify({ versao: 1, dados })), phb14)
  const f = guerreiro(3, 'cavaleiro-arcano')
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('button', { name: 'Combate', exact: true }).or(page.getByRole('link', { name: 'Combate', exact: true })).first().click()
  await page.getByRole('button', { name: 'Chamar criatura' }).click()
  await page.getByRole('searchbox', { name: 'Buscar' }).fill('lobo')
  await page.getByRole('button', { name: /^Lobo\b/ }).first().click()
  const bloco = page.getByRole('region', { name: 'Invocações' })
  await expect(bloco).toContainText('Lobo')
  await expect(bloco).toContainText('11 / 11 PV')
  await bloco.getByRole('button', { name: 'Tirar 1 PV de Lobo' }).click()
  await expect(bloco).toContainText('10 / 11 PV')
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/invocacoes-${test.info().project.name}.png`, fullPage: true })
  await bloco.getByRole('button', { name: 'Dispensar' }).click()
  await expect(bloco).not.toContainText('PV')
})
