import { useEffect, useState } from 'react'
import { FUNDOS, LARGURAS, LETRAS, lerVisual, type VisualDeAnotacoes } from '../../anotacoes/visual'
import { Dialogo } from './Dialogo'
import { Icone } from './Icone'

const CHAVE = 'tomo:anotacoes:visual:v1'

function ler(): VisualDeAnotacoes {
  try {
    return lerVisual(localStorage.getItem(CHAVE))
  } catch {
    return lerVisual(null)
  }
}

/** Botão de paleta (só o ícone, como o do tema do site) que muda fundo, letra e largura das anotações. Aplica o que foi escolhido enquanto estiver na tela. */
export function PersonalizarAnotacoes() {
  const [aberto, setAberto] = useState(false)
  const [visual, setVisual] = useState(ler)

  useEffect(() => {
    const raiz = document.documentElement
    raiz.dataset.anotFundo = visual.fundo
    raiz.dataset.anotLetra = visual.letra
    raiz.dataset.anotLargura = visual.largura
    try {
      localStorage.setItem(CHAVE, JSON.stringify(visual))
    } catch {
      /* sem armazenamento: vale só nesta visita */
    }
  }, [visual])
  useEffect(
    () => () => {
      const raiz = document.documentElement
      delete raiz.dataset.anotFundo
      delete raiz.dataset.anotLetra
      delete raiz.dataset.anotLargura
    },
    [],
  )

  const grupo = <T extends string>(titulo: string, lista: [T, string][], campo: keyof VisualDeAnotacoes) => (
    <div className="campo">
      <span className="rotulo">{titulo}</span>
      <div className="segmentos" role="group" aria-label={titulo}>
        {lista.map(([id, nome]) => (
          <button key={id} type="button" aria-pressed={visual[campo] === id} onClick={() => setVisual({ ...visual, [campo]: id })}>
            {nome}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <>
      <button type="button" className="botao botao--fantasma botao--icone anotacoes__personalizar" onClick={() => setAberto(true)} aria-label="Personalizar anotações" title="Personalizar anotações">
        <Icone nome="paleta" />
      </button>
      <Dialogo aberto={aberto} titulo="Personalizar anotações" aoFechar={() => setAberto(false)}>
        {grupo('Fundo da escrita', FUNDOS, 'fundo')}
        {grupo('Tamanho da letra', LETRAS, 'letra')}
        {grupo('Largura do texto', LARGURAS, 'largura')}
      </Dialogo>
    </>
  )
}
