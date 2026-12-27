/** A cor à escolha, em três barras: o tom, a força e a claridade. */
import { useEffect, useRef, useState } from 'react'
import type { Cor } from '../../../mapas/mapa'
import { deHex, paraHex, type Hsl } from '../../../mapas/cor'

const BARRAS = [
  { nome: 'Tom', i: 0, max: 359 },
  { nome: 'Força', i: 1, max: 100 },
  { nome: 'Claridade', i: 2, max: 100 },
] as const

/** O fundo de cada barra mostra o que ela muda na cor atual. */
function trilho(i: number, [h, s, l]: Hsl) {
  const paradas = i === 0 ? [0, 60, 120, 180, 240, 300, 359] : [0, 50, 100]
  return `linear-gradient(90deg, ${paradas.map((v) => paraHex(i === 0 ? [v, s, l] : i === 1 ? [h, v, l] : [h, s, v])).join(', ')})`
}

export function SeletorDeCor({ cor, aoEscolher }: { cor: string; aoEscolher: (c: Cor) => void }) {
  const [hsl, setHsl] = useState<Hsl>(() => deHex(cor))
  const caixa = useRef<HTMLDivElement>(null)
  const agora = useRef({ hsl, aoEscolher })
  agora.current = { hsl, aoEscolher }
  // A cor só vai para o mapa ao soltar a barra: cada passo do arrasto seria um Desfazer.
  useEffect(() => {
    const el = caixa.current!
    const confirmar = () => agora.current.aoEscolher(paraHex(agora.current.hsl))
    el.addEventListener('change', confirmar)
    return () => el.removeEventListener('change', confirmar)
  }, [])
  return (
    <div className="mapa__seletor" ref={caixa}>
      <span className="mapa__cor" style={{ background: paraHex(hsl) }} aria-hidden="true" />
      <div className="mapa__barras">
        {BARRAS.map((b) => (
          <input
            key={b.nome}
            type="range"
            min={0}
            max={b.max}
            value={hsl[b.i]}
            aria-label={b.nome}
            style={{ background: trilho(b.i, hsl) }}
            onChange={(e) => {
              const novo: Hsl = [...hsl]
              novo[b.i] = Number(e.target.value)
              agora.current.hsl = novo
              setHsl(novo)
            }}
          />
        ))}
      </div>
    </div>
  )
}
