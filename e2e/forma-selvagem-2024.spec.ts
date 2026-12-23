import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'

// Livro mínimo (inventado) só com a classe do druida de 2024 e o recurso da Forma Selvagem.
const LIVRO = {
  classes: [
    {
      id: 'druida-24',
      nome: 'Druida',
      pagina: 1,
      dadoDeVida: 8,
      resistencias: ['int', 'sab'],
      armaduras: ['leve'],
      armas: { categorias: ['simples'], especificas: [] },
      ferramentas: [],
      pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
      equipamentoFixo: [],
      equipamentoEscolhas: [],
      habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: 1, resumo: 'Faz algo.' }],
      niveisIncremento: [4, 8, 12, 16],
      nivelSubclasse: 3,
      nomeSubclasse: 'Círculo',
      recursos: [
        {
          id: 'forma24',
          nome: 'Forma Selvagem',
          pagina: 93,
          detalhe: '',
          recarga: 'longo',
          curtoRecupera: 1,
          porNivel: [0, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4],
          apartirDe: 2,
        },
      ],
    },
  ],
}

async function abrir(page: Page, estado = {}) {
  const f = { ...guerreiro(4), classeId: 'druida-24', subclasseId: null, escolhasDeClasse: {} }
  await page.addInitScript((livro) => localStorage.setItem('tomo:livro:phb24', JSON.stringify({ versao: 1, dados: livro })), LIVRO)
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [{ ...f, estado: { ...f.estado, ...estado } } as never])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
}

const salvo = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0])

test('escolhe e troca as formas conhecidas, assume uma e ganha PV temporários', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page)
  await expect(page.getByText('Formas conhecidas: 0 de 6')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Assumir uma forma' })).toBeDisabled()

  await page.getByRole('button', { name: 'Escolher formas conhecidas' }).click()
  const janela = page.getByRole('dialog', { name: 'Formas conhecidas' })
  await janela.locator('input[name="busca-fera"]').fill('lobo')
  await janela.getByRole('button', { name: /^Lobo ND 1\/4/ }).click()
  await janela.locator('input[name="busca-fera"]').fill('rato')
  await janela
    .getByRole('button', { name: /^Rato (✓ )?ND/ })
    .first()
    .click()
  await expect(janela.getByText('2 de 6 formas')).toBeVisible()
  // Desmarca o rato e marca a aranha: a troca de uma forma conhecida.
  await janela
    .getByRole('button', { name: /^Rato (✓ )?ND/ })
    .first()
    .click()
  await expect(janela.getByText('1 de 6 formas')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Formas conhecidas: 1 de 6')).toBeVisible()

  await page.getByRole('button', { name: 'Assumir uma forma' }).click()
  const lista = page.getByRole('dialog', { name: 'Escolher a fera' })
  await expect(lista.locator('button.ataque')).toHaveCount(1)
  await lista.getByRole('button', { name: /^Lobo ND 1\/4/ }).click()
  await expect(page.getByText('PV temporários: 4')).toBeVisible()
  const p = await salvo(page)
  expect(p.estado.forma).toMatchObject({ nome: 'Lobo', edicao: '2024' })
  expect(p.estado.pvTemporario).toBe(4)
  expect(p.estado.formasConhecidas).toHaveLength(1)
  expect(p.estado.recursosGastos.forma24).toBe(1)
  // O bloco Ataques passa a mostrar os da fera, com a mensagem, no lugar das armas.
  await expect(page.getByText(/seus ataques são os da fera/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Mordida/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Alabarda/ })).toHaveCount(0)
  expect(erros).toEqual([])
})
