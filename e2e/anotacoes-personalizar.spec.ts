import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('personalizar as anotações: ícone sem texto, fundo e letra ficam guardados', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem.tabela('anotacoes').push({ id: 'n1', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Porto', texto: 'Texto', compartilhada: false, etiqueta: null, ordem: 0, atualizado_em: '2026-12-01T00:00:00Z' })
  await page.goto('#/anotacoes/n1')
  const botao = page.getByRole('button', { name: 'Personalizar anotações' })
  await expect(botao).toBeVisible()
  await expect(botao).toHaveText('')
  await botao.click()
  const dialogo = page.getByRole('dialog', { name: 'Personalizar anotações' })
  await dialogo.getByRole('button', { name: 'Pautado' }).click()
  await dialogo.getByRole('button', { name: 'Grande' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-anot-fundo', 'pautado')
  await expect(page.locator('html')).toHaveAttribute('data-anot-letra', 'grande')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-anot-fundo', 'pautado')
})

test('no painel Personalizar nenhuma opção fica cortada, nem no celular', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem.tabela('anotacoes').push({ id: 'n1', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Porto', texto: 'Texto', compartilhada: false, etiqueta: null, ordem: 0, atualizado_em: '2026-12-01T00:00:00Z' })
  await page.goto('#/anotacoes/n1')
  await page.getByRole('button', { name: 'Personalizar anotações' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Personalizar anotações' })
  const caixa = (await dialogo.boundingBox())!
  for (const nome of ['Pergaminho', 'Quadriculado', 'Grande', 'Larga']) {
    const b = (await dialogo.getByRole('button', { name: nome }).boundingBox())!
    expect(b.x + b.width).toBeLessThanOrEqual(caixa.x + caixa.width)
  }
})

test('Mostrar data é por anotação: desligar numa não muda as outras', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'no celular a lista fica escondida com a anotação aberta')
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  const base = { campanha_id: null, pasta_id: null, autor: EU, texto: 'Texto', compartilhada: false, etiqueta: null, ordem: 0, atualizado_em: '2026-12-01T00:00:00Z' }
  nuvem.tabela('anotacoes').push({ ...base, id: 'n1', titulo: 'Porto' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'n2', titulo: 'Farol', ordem: 1 })
  await page.goto('#/anotacoes/n1')
  const lista = page.getByRole('navigation', { name: 'Pastas e anotações' })
  await expect(lista.getByText('1 de dez')).toHaveCount(2)
  await page.getByLabel('Mostrar data').uncheck()
  await expect(lista.getByText('1 de dez')).toHaveCount(1)
  await expect.poll(() => nuvem.tabela('anotacoes').find((n) => n.id === 'n1')?.mostrar_data).toBe(false)
  expect(nuvem.tabela('anotacoes').find((n) => n.id === 'n2')?.mostrar_data).not.toBe(false)
  await page.reload()
  await expect(page.getByLabel('Mostrar data')).not.toBeChecked()
  await page.getByLabel('Mostrar data').check()
  await expect(lista.getByText('1 de dez')).toHaveCount(2)
})

test('o check de Mostrar data fica centrado com o texto', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem.tabela('anotacoes').push({ id: 'n1', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Porto', texto: 'Texto', compartilhada: false, etiqueta: null, ordem: 0, atualizado_em: '2026-12-01T00:00:00Z' })
  await page.goto('#/anotacoes/n1')
  const rotulo = page.locator('label.opcao', { hasText: 'Mostrar data' })
  const caixa = (await rotulo.locator('input').boundingBox())!
  const texto = (await rotulo.locator('span').boundingBox())!
  const pilula = (await rotulo.boundingBox())!
  const meio = (b: { y: number; height: number }) => b.y + b.height / 2
  expect(Math.abs(meio(caixa) - meio(texto))).toBeLessThan(1.5)
  expect(Math.abs(meio(caixa) - meio(pilula))).toBeLessThan(1.5)
})
