import { expect, test } from '@playwright/test'
import { EU, ligarNuvem, OUTRO } from './nuvem-simulada'

// Um pixel: basta para o navegador mostrar a imagem.
const FOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='

test('a mesa mostra a foto de quem tem e a inicial de quem não tem', async ({ page }) => {
  await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'Mesa', mestre: OUTRO }],
    membros: [
      { campanha_id: 'c1', usuario: EU, apelido: 'Bia', personagem_id: 'f1', sistema: 'dnd5e', retrato: FOTO },
      { campanha_id: 'c1', usuario: OUTRO, apelido: 'Caio', personagem_id: 'f2', sistema: 'dnd5e' },
    ],
  })
  await page.goto('#/c/c1')
  const mesa = page.locator('.mesa')
  await expect(mesa.getByRole('img', { name: 'Foto de Bia' })).toBeVisible()
  await expect(mesa.getByRole('img')).toHaveCount(1)
  await expect(mesa.locator('.mesa__inicial')).toHaveText('C')
})
