import { invocacoesAAvisar, marcarAvisoVisto } from '../../../regras/dnd5e/motor/invocacoes'
import type { PropsBloco } from './contexto'

/** A concentração acabou e há criaturas dela na ficha: avisa em qualquer aba, sem tirar ninguém. */
export function AvisoDeInvocacoes({ p, atualizar }: Pick<PropsBloco, 'p' | 'atualizar'>) {
  const soltas = invocacoesAAvisar(p)
  if (soltas.length === 0) return null
  const hostis = soltas.filter((i) => i.ficaHostil)
  const demais = soltas.filter((i) => !i.ficaHostil)
  const nomes = (l: typeof soltas) => l.map((i) => i.nome).join(', ')
  return (
    <div className="aviso aviso-invocacoes" role="alert">
      <div>
        <strong>Concentração encerrada.</strong>
        {demais.length > 0 && <p>Ainda na ficha: {nomes(demais)}.</p>}
        {hostis.length > 0 && (
          <p>
            {nomes(hostis)}: não some e fica hostil.
          </p>
        )}
      </div>
      <button type="button" className="botao botao--fantasma" onClick={() => atualizar(marcarAvisoVisto(p))}>
        Ok
      </button>
    </div>
  )
}
