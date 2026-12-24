/** O ataque do jogador no combate da campanha soma o mesmo que a janela de ataque da ficha. */
import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { EU, ligarNuvem, participante, vigiarErros } from './nuvem-simulada'
import type { Personagem } from '../src/regras/dnd5e/tipos'

async function atacarNaCampanha(page: Page, ficha: Personagem) {
  const totais: number[] = []
  await ligarNuvem(page, {
    campanhas: [{ id: 'c1', mestre: 'outra-pessoa' }],
    membros: [{ campanha_id: 'c1', usuario: EU, apelido: 'Eu', personagem_id: ficha.id }],
    combates: [{ vez: 'eu' }],
    participantes: [
      participante({ id: 'eu', nome: ficha.nome, personagem_id: ficha.id }),
      participante({ id: 'orc', nome: 'Orc', tipo: 'monstro', usuario: null, personagem_id: null, pv: null, pv_max: null, ca: null }),
    ],
  })
  await page.route(/\/rest\/v1\/rpc\/atacar/, async (rota) => {
    totais.push((rota.request().postDataJSON() as { total: number }).total)
    await rota.fulfill({ json: { acertou: true, ataque: 1 } })
  })
  await guardarFichas(page, [ficha])
  await page.goto('#/c/c1/combate')
  await page.getByRole('button', { name: `Atacar com ${ficha.nome}`, exact: true }).click()
  return { janela: page.getByRole('dialog'), totais }
}

test('Bênção entra na jogada e a condição dá desvantagem', async ({ page }) => {
  const erros = vigiarErros(page)
  const f = guerreiro(3)
  const { janela, totais } = await atacarNaCampanha(page, {
    ...f,
    estado: { ...f.estado, efeitos: [{ id: 'bencao' }], condicoes: ['envenenado'] },
  })
  await expect(janela.getByText('Desvantagem: Envenenado')).toBeVisible()
  await janela.getByRole('button', { name: /Rolar ataque/ }).click()
  await expect(janela.getByText('Acertou!').or(janela.getByText('Acerto crítico!'))).toBeVisible()
  expect(totais).toHaveLength(1)
  await expect(page.getByText(/\(\+ Bênção.*Envenenado/).first()).toBeVisible()
  await janela.getByRole('button', { name: /Rolar dano/ }).click()
  await expect(janela.getByRole('button', { name: /Aplicar \d+ de dano em Orc/ })).toBeVisible()
  expect(erros).toEqual([])
})

test('Destruição Divina sem espaço de 1º círculo usa e gasta o de 2º', async ({ page }) => {
  const f = { ...guerreiro(5), classeId: 'paladino', subclasseId: null, escolhasDeClasse: { estiloDeLuta: 'defesa' } }
  const { janela } = await atacarNaCampanha(page, { ...f, estado: { ...f.estado, espacosGastos: [4] } })
  await janela.getByRole('button', { name: /Rolar ataque/ }).click()
  await janela.getByRole('checkbox', { name: /Destruição Divina \(\+3d8\)/ }).check()
  await janela.getByRole('button', { name: /Rolar dano \(.*3d8/ }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0].estado.espacosGastos)).toEqual([4, 1])
})
