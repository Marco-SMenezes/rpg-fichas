import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const phb14 = JSON.parse(readFileSync(new URL('../src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

const aba = (page: Page, nome: string) => page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: nome, exact: true })

/** Livro de teste com dados inventados: o conteúdo de verdade dos livros fica só na nuvem. */
function livroComPoderes() {
  const livro = structuredClone(phb14)
  const sub = livro.subclasses.find((s: { id: string }) => s.id === 'cavaleiro-arcano')
  sub.escolhas = [
    ...(sub.escolhas ?? []),
    {
      id: 'terrenoInventado',
      nivel: 3,
      pagina: 1,
      rotulo: 'Terreno inventado',
      troca: 'longo',
      opcoes: [
        { id: 'gelo', nome: 'Terreno de gelo', resumo: 'x', mecanicas: [{ nivel: 3, resistenciasDano: ['frio'] }] },
        { id: 'brasa', nome: 'Terreno de brasa', resumo: 'x', mecanicas: [{ nivel: 3, resistenciasDano: ['fogo'] }] },
      ],
    },
  ]
  sub.mecanicas = [
    { nivel: 3, ativavel: { id: 'asas-inventadas', nome: 'Asas inventadas', resumo: 'Voo de 18 m por 1 hora.' }, movimento: { tipo: 'voo', metros: 18 } },
    { nivel: 3, ativavel: { id: 'forma-inventada', nome: 'Forma inventada', resumo: 'Resistência a dano de veneno.' }, resistenciasDano: ['veneno'] },
  ]
  livro.talentos = [
    ...(livro.talentos ?? []),
    {
      id: 'phb14-talento-inventado',
      nome: 'Talento inventado',
      pagina: 1,
      resumo: 'x',
      mecanicas: [
        { danoExtra: { nome: 'Golpe pesado', expressao: '10', detalhe: 'Troca precisão por dano com arma pesada.', ataque: -5, armas: 'pesada', proficiente: true } },
        { aoAtacar: { nome: 'Perfurar', detalhe: 'Uma vez por turno: jogue de novo um dado de dano.', tipos: ['perfurante'] } },
        { aoAtacar: { nome: 'Talhar', detalhe: 'Uma vez por turno: reduz o deslocamento do alvo em 3 m.', tipos: ['cortante'] } },
      ],
    },
  ]
  return livro
}

async function abrir(page: Page, livro: unknown, ficha: ReturnType<typeof guerreiro>) {
  await ligarNuvem(page, { logado: false })
  await page.addInitScript((dados) => localStorage.setItem('tomo:livro:phb14', JSON.stringify({ versao: 1, dados })), livro)
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
}

test('poderes ligam e desligam o voo, e a escolha do terreno troca na ficha', async ({ page }) => {
  const f = guerreiro(3, 'cavaleiro-arcano')
  f.escolhasDeClasse = { ...f.escolhasDeClasse, terrenoInventado: 'gelo' }
  await abrir(page, livroComPoderes(), f)
  await aba(page, 'Geral').click()

  const poderes = page.getByRole('group', { name: 'Poderes' })
  const asas = poderes.getByRole('button', { name: 'Asas inventadas' })
  await expect(asas).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.valor', { hasText: 'voo' })).toHaveCount(0)
  await asas.click()
  await expect(asas).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Voo de 18 m por 1 hora.')).toBeVisible()
  await expect(page.locator('.valor', { hasText: 'voo' })).toContainText('18')

  const terreno = page.getByLabel('Terreno inventado')
  await expect(terreno).toHaveValue('gelo')
  await terreno.selectOption('brasa')
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0])
  expect(salvo.escolhasDeClasse.terrenoInventado).toBe('brasa')
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/geral-${test.info().project.name}.png`, fullPage: true })
})

test('descansar desliga os poderes', async ({ page }) => {
  const f = guerreiro(3, 'cavaleiro-arcano')
  f.escolhasDeClasse = { ...f.escolhasDeClasse, terrenoInventado: 'gelo' }
  f.estado = { ...f.estado, poderes: ['asas-inventadas'] }
  await abrir(page, livroComPoderes(), f)
  await aba(page, 'Geral').click()
  await expect(page.getByRole('group', { name: 'Poderes' }).getByRole('button', { name: 'Asas inventadas' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Descansar', exact: true }).click()
  await page.getByRole('button', { name: 'Fazer descanso longo' }).click()
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0])
  expect(salvo.estado.poderes).toEqual([])
})

test('talento: o −5 por +10 só aparece com arma pesada, entra na rolagem, e os lembretes seguem o tipo de dano', async ({ page }) => {
  const f = guerreiro(4, 'campeao')
  f.incrementos = [{ nivel: 4, aumentos: {}, talento: { id: 'phb14-talento-inventado', escolhas: {} } }]
  await abrir(page, livroComPoderes(), f)
  await aba(page, 'Combate').click()

  await page.locator('button.ataque', { hasText: 'Alabarda' }).first().click()
  const janela = page.getByRole('dialog')
  const golpe = janela.getByRole('checkbox', { name: /Golpe pesado/ })
  await expect(golpe).toBeVisible()
  await expect(janela.getByText(/−5 no ataque/)).toBeVisible()
  await expect(janela.getByText('Talhar.')).toBeVisible()
  await expect(janela.getByText('Perfurar.')).toHaveCount(0)
  await golpe.check()
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/ataque-${test.info().project.name}.png` })
  await janela.getByRole('button', { name: 'Rolar ataque' }).click()
  await expect(page.getByText(/Ataque: Alabarda \(−5 Golpe pesado\)/).first()).toBeVisible()
})

test('ao entrar em fúria, a ficha pergunta a opção e mostra as resistências', async ({ page }) => {
  const livro = structuredClone(phb14)
  const sub = livro.subclasses.find((s: { id: string }) => s.id === 'totemico')
  const escolha = {
    id: 'bichoInventado',
    nivel: 3,
    pagina: 1,
    rotulo: 'Bicho inventado',
    troca: 'furia',
    opcoes: [
      { id: 'um', nome: 'Bicho um', resumo: 'Nada de especial.' },
      { id: 'dois', nome: 'Bicho dois', resumo: 'Resistência a dano de veneno.', mecanicas: [{ nivel: 3, quando: 'furia', resistenciasDano: ['venenoso'] }] },
    ],
  }
  sub.escolhas = [escolha]
  const f = guerreiro(3, 'campeao')
  f.classeId = 'barbaro'
  f.subclasseId = 'totemico'
  f.escolhasDeClasse = {}
  f.inventario = f.inventario.map((i) => ({ ...i, equipado: false }))
  await abrir(page, livro, f)
  await aba(page, 'Combate').click()

  const furia = page.getByRole('group', { name: 'Fúria' })
  await furia.getByRole('button', { name: 'Em fúria' }).click()
  const janela = page.getByRole('dialog', { name: 'Entrar em fúria' })
  const entrar = janela.getByRole('button', { name: 'Entrar em fúria' })
  await expect(entrar).toBeDisabled()
  await janela.getByRole('button', { name: 'Bicho dois' }).click()
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/entrar-em-furia-${test.info().project.name}.png` })
  await entrar.click()
  await expect(janela).toBeHidden()
  await expect(furia.getByRole('button', { name: 'Em fúria' })).toHaveAttribute('aria-pressed', 'true')

  await aba(page, 'Perícias').click()
  const resistencias = page.getByText('contundente, cortante, perfurante, venenoso')
  await expect(resistencias).toBeVisible()
  if (process.env.PREVIA) await resistencias.locator('xpath=ancestor::section[1]').screenshot({ path: `${process.env.PREVIA}/resistencias-${test.info().project.name}.png` })
  await aba(page, 'Combate').click()
  await furia.getByRole('button', { name: 'Fora' }).click()
  await aba(page, 'Perícias').click()
  await expect(resistencias).toHaveCount(0)
})
