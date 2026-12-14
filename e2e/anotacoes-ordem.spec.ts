import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('sobe e desce uma anotação na lista, e a ordem fica guardada', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  const base = { pasta_id: null, autor: EU, compartilhada: false, campanha_id: null, etiqueta: null, ordem: 0, atualizado_em: '2026-12-01T00:00:00Z' }
  nuvem.tabela('anotacoes').push({ ...base, id: 'a', titulo: 'Alfa', texto: '' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'b', titulo: 'Beta', texto: '' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'c', titulo: 'Gama', texto: '' })
  await page.goto('#/anotacoes')
  const lista = page.getByRole('navigation', { name: 'Pastas e anotações' })
  const nomes = () => lista.locator('.arquivo__nome').allTextContents()
  await expect.poll(nomes).toEqual(['Alfa', 'Beta', 'Gama'])

  await lista.getByRole('button', { name: /Gama/ }).click()
  await expect(page.getByRole('button', { name: /Descer/ })).toBeDisabled()
  await page.getByRole('button', { name: /Subir/ }).click()
  await page.getByRole('button', { name: /Subir/ }).click()
  await expect(page.getByRole('button', { name: /Subir/ })).toBeDisabled()
  await expect.poll(() => nuvem.tabela('anotacoes').find((n) => n.id === 'c')?.ordem).toBe(0)
  await expect.poll(() => nuvem.tabela('anotacoes').find((n) => n.id === 'a')?.ordem).toBe(1)

  // Ao voltar para a lista, a ordem escolhida aparece.
  // No computador a lista já fica ao lado; só no celular há o botão Voltar.
  if ((page.viewportSize()?.width ?? 0) < 960) await page.getByRole('button', { name: 'Voltar' }).click()
  await expect.poll(nomes).toEqual(['Gama', 'Alfa', 'Beta'])
  await page.reload()
  await expect.poll(nomes).toEqual(['Gama', 'Alfa', 'Beta'])
})
