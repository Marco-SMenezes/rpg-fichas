import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGM4YWCAFTEMLQkAEHtKAfrZtRkAAAAASUVORK5CYII=', 'base64')

test('imagem ou mapa entra na anotação, aparece lida, amplia e some ao apagar', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem
    .tabela('anotacoes')
    .push({ id: 'n1', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Mina', texto: 'Mapa abaixo.', etiqueta: null, compartilhada: false })
  await page.goto('#/anotacoes/n1')
  await page.getByRole('button', { name: 'Editar texto' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'mapa-da-mina.png', mimeType: 'image/png', buffer: PNG })
  const campo = page.getByLabel('Texto', { exact: true })
  await expect(campo).toHaveValue(/!\[mapa-da-mina\]\(img:[\w-]+\)/)
  await expect.poll(() => nuvem.tabela('anotacoes_imagens')[0]?.imagem).toMatch(/^data:image\/jpeg;base64,/)
  await expect.poll(() => nuvem.tabela('anotacoes')[0]?.texto).toContain('](img:')

  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByRole('img', { name: 'mapa-da-mina' })).toBeVisible()
  await page.getByRole('button', { name: /Ampliar imagem/ }).click()
  await expect(page.getByRole('dialog').getByRole('img', { name: 'mapa-da-mina' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Editar texto' }).click()
  await page.getByRole('button', { name: /Apagar imagem mapa-da-mina/ }).click()
  await expect.poll(() => nuvem.tabela('anotacoes_imagens').length).toBe(0)
  await expect(campo).not.toHaveValue(/img:/)
})
