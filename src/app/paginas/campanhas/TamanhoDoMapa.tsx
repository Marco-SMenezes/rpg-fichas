/** Largura e altura, em quadrados, dos mapas de região e de cidade, escolhendo o lado que muda. */
import { useState } from 'react'
import { ALTURAS, LARGURAS, type LadoX, type LadoY, type Quadrados } from '../../../mapas/tamanho'
import { Dialogo } from '../../componentes/Dialogo'

export function TamanhoDoMapa<T>({
  tamanho,
  redimensionar,
  aoMudar,
}: {
  tamanho: Quadrados
  redimensionar: (para: Quadrados, ladoX: LadoX, ladoY: LadoY) => { novo: T; perdeu: boolean }
  aoMudar: (novo: T, andou: Quadrados) => void
}) {
  const [ladoX, setLadoX] = useState<LadoX>('direita')
  const [ladoY, setLadoY] = useState<LadoY>('baixo')
  // Diminuir por cima de algo desenhado pede confirmação.
  const [corte, setCorte] = useState<{ novo: T; andou: Quadrados } | null>(null)

  const mudar = (para: Quadrados) => {
    const { novo, perdeu } = redimensionar(para, ladoX, ladoY)
    // Quantos quadrados o desenho andou: só anda quando o lado que muda é o esquerdo ou o de cima.
    const andou = { l: ladoX === 'esquerda' ? para.l - tamanho.l : 0, a: ladoY === 'cima' ? para.a - tamanho.a : 0 }
    if (perdeu) setCorte({ novo, andou })
    else aoMudar(novo, andou)
  }
  const medida = (rotulo: string, valor: number, opcoes: number[], aplicar: (n: number) => void) => (
    <label>
      {rotulo}
      <select value={valor} onChange={(e) => aplicar(Number(e.target.value))}>
        {[...new Set([...opcoes, valor])]
          .sort((a, b) => a - b)
          .map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
      </select>
    </label>
  )
  const lados = <L extends string>(rotulo: string, opcoes: L[], escolhido: L, escolher: (l: L) => void) => (
    <div className="editor-mapa__grupo">
      <span aria-hidden="true">Muda o lado</span>
      <div className="segmentos segmentos--iguais" role="group" aria-label={rotulo}>
        {opcoes.map((l) => (
          <button key={l} type="button" aria-pressed={escolhido === l} onClick={() => escolher(l)}>
            {l[0]!.toUpperCase() + l.slice(1)}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <>
      <div className="mapa__medidas" role="group" aria-label="Tamanho do mapa, em quadrados">
        <div className="mapa__medida">
          {medida('Largura', tamanho.l, LARGURAS, (l) => mudar({ ...tamanho, l }))}
          {lados('Lado que muda na horizontal', ['esquerda', 'direita'], ladoX, setLadoX)}
        </div>
        <div className="mapa__medida">
          {medida('Altura', tamanho.a, ALTURAS, (a) => mudar({ ...tamanho, a }))}
          {lados('Lado que muda na vertical', ['cima', 'baixo'], ladoY, setLadoY)}
        </div>
      </div>
      <Dialogo
        aberto={!!corte}
        titulo="Diminuir apaga parte do mapa"
        aoFechar={() => setCorte(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setCorte(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                aoMudar(corte!.novo, corte!.andou)
                setCorte(null)
              }}
            >
              Diminuir
            </button>
          </>
        }
      >
        <p>O que ficou fora do tamanho novo sai do mapa. Dá para voltar no Desfazer.</p>
      </Dialogo>
    </>
  )
}
