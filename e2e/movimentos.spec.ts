import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { guerreiro, guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const phb14 = JSON.parse(readFileSync(new URL('../src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

test('o bloco de deslocamento mostra escalada e natação que vêm de um livro', async ({ page }) => {
  const livro = structuredClone(phb14)
  const sub = livro.subclasses.find((s: { id: string }) => s.id === 'cavaleiro-arcano')
  sub.mecanicas = [
    { nivel: 3, movimento: { tipo: 'escalada' } },
    { nivel: 3, movimento: { tipo: 'natacao', metros: 12 } },
  ]
  await ligarNuvem(page, { logado: false })
  await page.addInitScript((dados) => localStorage.setItem('tomo:livro:phb14', JSON.stringify({ versao: 1, dados })), livro)
  const f = guerreiro(3, 'cavaleiro-arcano')
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  const bloco = page.locator('.valor', { hasText: 'escalada' })
  await expect(bloco).toContainText('natação 12')
  await expect(bloco.locator('.valor__numero')).toContainText('9 m')
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/movimentos-${test.info().project.name}.png` })
})

test('em tela estreita (360 px) o título Deslocamento e a linha de movimentos não cortam', async ({ page }) => {
  const livro = structuredClone(phb14)
  const sub = livro.subclasses.find((s: { id: string }) => s.id === 'cavaleiro-arcano')
  sub.mecanicas = [{ nivel: 3, movimento: { tipo: 'escalada' } }, { nivel: 3, movimento: { tipo: 'natacao', metros: 12 } }]
  await page.setViewportSize({ width: 360, height: 740 })
  await ligarNuvem(page, { logado: false })
  await page.addInitScript((dados) => localStorage.setItem('tomo:livro:phb14', JSON.stringify({ versao: 1, dados })), livro)
  const f = guerreiro(3, 'cavaleiro-arcano')
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  const bloco = page.locator('.bloco-ficha', { hasText: 'escalada' })
  const titulo = bloco.locator('.bloco-ficha__titulo')
  await expect(titulo).toHaveText('Deslocamento')
  expect(await titulo.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  const linha = bloco.locator('.valor__detalhe--quebra')
  expect(await linha.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await bloco.screenshot({ path: `${process.env.PREVIA ?? '/tmp'}/deslocamento-360.png` })
})
