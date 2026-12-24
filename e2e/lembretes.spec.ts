import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { guerreiro, guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const phb14 = JSON.parse(readFileSync(new URL('../src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

test('a aba Combate lembra as reações que as habilidades dão', async ({ page }) => {
  const livro = structuredClone(phb14)
  const sub = livro.subclasses.find((s: { id: string }) => s.id === 'cavaleiro-arcano')
  sub.habilidades[0].resumo = 'Reação: quando uma criatura a até 1,5 m acerta um aliado, você a ataca com uma arma corpo a corpo.'
  await ligarNuvem(page, { logado: false })
  await page.addInitScript((dados) => localStorage.setItem('tomo:livro:phb14', JSON.stringify({ versao: 1, dados })), livro)
  const f = guerreiro(3, 'cavaleiro-arcano')
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  const abas = page.locator('.abas-ficha__aba')
  if (await abas.first().isVisible().catch(() => false)) await page.getByRole('button', { name: 'Combate', exact: true }).or(page.getByRole('link', { name: 'Combate', exact: true })).first().click()
  const bloco = page.getByRole('region', { name: 'Reações' })
  await expect(bloco).toContainText('Quando uma criatura a até 1,5 m acerta um aliado')
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/lembretes-${test.info().project.name}.png` })
})
