import { expect, test } from '@playwright/test'
import { guardarPersonagensDoMestre, personagemDoMestre } from './fichas'
import { campanha, ligarNuvem } from './nuvem-simulada'

test('elenco: no computador a ficha fica ao lado da lista; no celular abre embaixo', async ({ page }, info) => {
  await ligarNuvem(page, { logado: false })
  await guardarPersonagensDoMestre(page, [
    personagemDoMestre('Capitã Lia', 'aliado'),
    personagemDoMestre('Orc Chefe', 'inimigo', { tracos: [{ nome: 'Fúria', texto: 'Ataca com o machado.' }] }),
  ])
  await page.goto('#/meus-personagens')
  const lista = page.locator('.lista__itens')
  const orc = page.locator('li.bestiario__item', { hasText: 'Orc Chefe' })
  if (info.project.name === 'computador') {
    // Sem tocar em nada, o primeiro da lista já aparece ao lado.
    const ficha = page.getByRole('region', { name: 'Ficha de Capitã Lia' })
    await expect(ficha).toBeVisible()
    expect((await ficha.boundingBox())!.x).toBeGreaterThan((await lista.boundingBox())!.x + (await lista.boundingBox())!.width)
    await orc.locator('.bestiario__abrir').click()
    const outra = page.getByRole('region', { name: 'Ficha de Orc Chefe' })
    await expect(outra).toBeVisible()
    // Só a página rola: o painel não tem rolagem própria.
    expect(await outra.evaluate((el) => getComputedStyle(el).overflowY)).toBe('visible')
    // Nome e Editar no alto; o traço começa fechado e a setinha abre.
    await expect(outra.getByRole('heading', { name: 'Orc Chefe' })).toBeVisible()
    await expect(outra.getByRole('link', { name: 'Editar' })).toBeVisible()
    await expect(outra.getByText('Ataca com o machado.')).toBeHidden()
    await outra.getByText('Fúria', { exact: true }).click()
    await expect(outra.getByText('Ataca com o machado.')).toBeVisible()
    // A linha inteira do escolhido fica marcada, com o botão Editar dentro.
    await expect(orc.locator('.pj')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    // Nenhuma risca encostada nos cantos do escolhido.
    await expect(orc).toHaveCSS('border-bottom-width', '0px')
    await expect(lista).toHaveCSS('border-top-width', '0px')
  } else {
    await expect(page.locator('.bestiario__bloco')).toHaveCount(0)
    await orc.locator('.bestiario__abrir').click()
    await expect(orc.locator('.bestiario__bloco')).toBeVisible()
  }
})

test('trilhas e mapas vazios: a frase fica centralizada embaixo do botão', async ({ page }) => {
  await ligarNuvem(page, { campanhas: [campanha({ id: 'c1' })] })
  for (const [aba, frase, botao] of [
    ['trilhas', 'Nenhuma cena ainda.', 'Nova cena'],
    ['mapas', 'Nenhum mapa salvo.', 'Novo mapa'],
  ] as const) {
    await page.goto(`#/c/c1/${aba}`)
    // A página ainda pode se ajeitar enquanto carrega: mede as duas caixas juntas até assentar.
    await expect(async () => {
      const p = (await page.getByText(frase).boundingBox())!
      // Nos mapas são dois botões: o que fica centralizado é o par.
      const alvo = page.getByRole('button', { name: botao })
      const b = (await (aba === 'mapas' ? alvo.locator('..') : alvo).boundingBox())!
      expect(p.y).toBeGreaterThan(b.y + b.height)
      expect(Math.abs(p.x + p.width / 2 - (b.x + b.width / 2))).toBeLessThan(2)
    }).toPass()
  }
})
