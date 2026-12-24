import { expect, test } from '@playwright/test'
import { guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'

for (const [classe, atributos, nome] of [
  ['mago', { for: 10, des: 12, con: 12, int: 16, sab: 10, car: 10 }, 'Inteligência'],
  ['clerigo', { for: 10, des: 12, con: 12, int: 10, sab: 16, car: 10 }, 'Sabedoria'],
  ['bardo', { for: 10, des: 12, con: 12, int: 10, sab: 10, car: 16 }, 'Carisma'],
] as const)
  test(`quadro Atributo cabe: ${nome}`, async ({ page }) => {
    const p = criarPersonagem({
      nome: 'T',
      conceito: '',
      jogador: '',
      racaId: 'humano',
      subracaId: null,
      classeId: classe,
      subclasseId: null,
      antecedenteId: 'soldado',
      metodoAtributos: 'manual',
      atributosBase: atributos,
      periciasEscolhidas: [],
      especializacoes: [],
      ferramentasEscolhidas: [],
      idiomasEscolhidos: [],
      equipamento: {},
    })
    await ligarNuvem(page, { logado: false })
    await guardarFichas(page, [{ ...p, id: 'pj-1', nivel: 9 }])
    await page.goto('#/p/pj-1')
    await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Magias', exact: true }).click()
    const palavra = page.locator('.destaques__palavra')
    await expect(palavra).toHaveText(nome)
    const caixa = await palavra.evaluate((el) => ({
      sobra: el.scrollWidth - el.clientWidth,
      pai: el.parentElement!.getBoundingClientRect().right - el.getBoundingClientRect().right,
    }))
    expect(caixa.sobra).toBeLessThanOrEqual(0)
    if (process.env.PREVIA)
      await page.locator('.destaques').screenshot({ path: `${process.env.PREVIA}/atributo-${nome}-${test.info().project.name}.png` })
  })
