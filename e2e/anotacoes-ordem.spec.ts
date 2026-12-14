import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('arrastar uma anotação para cima de outra troca a ordem, e a ordem fica guardada', async ({ page }, info) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  const base = { pasta_id: null, autor: EU, compartilhada: false, campanha_id: null, etiqueta: null, ordem: 0, atualizado_em: '2026-12-01T00:00:00Z' }
  nuvem.tabela('anotacoes').push({ ...base, id: 'a', titulo: 'Alfa', texto: '' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'b', titulo: 'Beta', texto: '' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'c', titulo: 'Gama', texto: '' })
  await page.goto('#/anotacoes')
  const lista = page.getByRole('navigation', { name: 'Pastas e anotações' })
  const nomes = () => lista.locator('.arquivo__nome').allTextContents()
  await expect.poll(nomes).toEqual(['Alfa', 'Beta', 'Gama'])

  // Arrastar a Gama para cima da Alfa: ela toma o lugar da Alfa. Com mouse é o arrastar do navegador; no celular, segurar e arrastar.
  const gama = lista.getByRole('button', { name: /Gama/ })
  const alfa = lista.getByRole('button', { name: /Alfa/ })
  if (info.project.name === 'celular') {
    const de = (await gama.boundingBox())!
    const para = (await alfa.boundingBox())!
    await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(500)
    await page.mouse.move(para.x + para.width / 2, para.y + para.height / 2, { steps: 5 })
    await page.mouse.up()
  } else {
    await gama.dragTo(alfa)
  }
  await expect.poll(() => nuvem.tabela('anotacoes').find((n) => n.id === 'c')?.ordem).toBe(0)
  await expect.poll(() => nuvem.tabela('anotacoes').find((n) => n.id === 'a')?.ordem).toBe(1)
  await expect(page.getByRole('button', { name: /Subir|Descer/ })).toHaveCount(0)
  await expect.poll(nomes).toEqual(['Gama', 'Alfa', 'Beta'])
  await page.reload()
  await expect.poll(nomes).toEqual(['Gama', 'Alfa', 'Beta'])
})
