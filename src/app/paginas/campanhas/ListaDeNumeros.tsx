/** A lista dos lugares numerados no mapa de região. Tocar num nome marca o lugar. */
import { numerados, type Lugar, type Regiao } from '../../../mapas/regiao'

export function ListaDeNumeros({ regiao, marcado, aoTocar }: { regiao: Regiao; marcado: Lugar | null; aoTocar: (l: Lugar) => void }) {
  const lugares = regiao.nomes === 'numeros' ? numerados(regiao) : []
  if (!lugares.length) return null
  return (
    <ol className="regiao__numeros" aria-label="Lugares do mapa">
      {lugares.map((l, i) => (
        <li key={i}>
          <button type="button" aria-pressed={l === marcado} onClick={() => aoTocar(l)}>
            <span>{i + 1}.</span> {l.nome}
          </button>
        </li>
      ))}
    </ol>
  )
}
