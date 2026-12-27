import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

// Livro mínimo (inventado): uma classe de 2024 com Maestria em Arma e a maestria de duas armas.
const LIVRO = {
  maestrias: { adaga: 'agil', espadaCurta: 'afligir' },
  classes: [
    {
      id: 'ladino-24',
      nome: 'Ladino',
      pagina: 1,
      dadoDeVida: 8,
      resistencias: ['des', 'int'],
      armaduras: ['leve'],
      armas: { categorias: ['simples'], especificas: [] },
      ferramentas: [],
      pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
      equipamentoFixo: [],
      equipamentoEscolhas: [],
      habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: 1, resumo: 'Faz algo.' }],
      niveisIncremento: [4, 8, 12, 16],
      nivelSubclasse: 3,
      nomeSubclasse: 'Subclasse',
      mecanicas: [{ nivel: 1, extra: { nome: 'Maestria em arma', valor: '2' } }],
    },
  ],
}

test('a maestria em arma mostra quais armas e o que cada uma faz, não só o número', async ({ page }) => {
  const f = { ...guerreiro(1), classeId: 'ladino-24', subclasseId: null, escolhasDeClasse: { maestria1: 'adaga', maestria2: 'espadaCurta' } }
  await page.addInitScript((livro) => localStorage.setItem('tomo:livro:phb24', JSON.stringify({ versao: 1, dados: livro })), LIVRO)
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [f as never])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  const linha = page.locator('.definicoes__linha', { hasText: 'Maestria em arma' })
  await expect(linha).toContainText('Adaga: ')
  await expect(linha).toContainText('Espada curta: ')
  await page.locator('dl.definicoes', { has: linha }).screenshot({ path: '/tmp/telas/maestria.png' })
})
