import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('a anotação abre lida, com negrito e caixas que marcam e salvam', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem
    .tabela('anotacoes')
    .push({ id: 'n1', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Plano', texto: '# Passos\nAo **forte** ataque\n- [ ] achar o mapa\n- [x] falar com o taverneiro', compartilhada: false })
  await page.goto('#/anotacoes')
  await page.getByRole('button', { name: /Plano/ }).click()
  await expect(page.getByRole('heading', { name: 'Passos' })).toBeVisible()
  await expect(page.locator('.formatado strong')).toHaveText('forte')
  await expect(page.getByLabel('Texto')).toHaveCount(0)

  await page.getByRole('checkbox', { name: 'achar o mapa' }).check()
  await expect.poll(() => nuvem.tabela('anotacoes')[0].texto).toContain('- [x] achar o mapa')

  await page.getByRole('button', { name: 'Editar texto' }).click()
  const campo = page.getByLabel('Texto', { exact: true })
  await campo.fill('abc')
  await campo.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 3))
  await page.getByRole('button', { name: 'Negrito' }).click()
  await expect(campo).toHaveValue('**abc**')
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect.poll(() => nuvem.tabela('anotacoes')[0].texto).toBe('**abc**')
  await expect(page.locator('.formatado strong')).toHaveText('abc')
})
