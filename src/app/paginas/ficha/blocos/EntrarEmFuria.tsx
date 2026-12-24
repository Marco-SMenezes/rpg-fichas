import { useState } from 'react'
import type { FichaCalculada } from '../../../../regras/dnd5e/motor/ficha'
import { alternarFuria, trocarEscolha } from '../../../../regras/dnd5e/motor/progressao'
import { Dialogo } from '../../../componentes/Dialogo'
import type { PropsBloco } from '../contexto'

interface Props extends Pick<PropsBloco, 'p' | 'atualizar'> {
  trocas: FichaCalculada['trocas']
  aberto: boolean
  aoFechar: () => void
}

/** Ao entrar em fúria, pergunta o que se escolhe a cada vez; vem marcado o que foi usado na última. */
export function EntrarEmFuria({ aberto, aoFechar, ...props }: Props) {
  return (
    <Dialogo aberto={aberto} titulo="Entrar em fúria" aoFechar={aoFechar}>
      <Opcoes {...props} aoFechar={aoFechar} />
    </Dialogo>
  )
}

/** Fica dentro do diálogo para a marcação recomeçar da ficha a cada vez que ele abre. */
function Opcoes({ p, atualizar, trocas, aoFechar }: Omit<Props, 'aberto'>) {
  const [marcadas, setMarcadas] = useState<Record<string, string>>(() => Object.fromEntries(trocas.map((t) => [t.id, t.valor])))
  const entrar = () => {
    const escolhido = trocas.reduce((q, t) => (marcadas[t.id] ? trocarEscolha(q, t.id, marcadas[t.id]!) : q), p)
    atualizar(alternarFuria(escolhido, true))
    aoFechar()
  }
  return (
    <div className="condicoes">
      {trocas.map((t) => {
        const marcada = t.opcoes.find((o) => o.id === marcadas[t.id])
        return (
          <div key={t.id} className="condicoes__linha">
            <span className="rotulo">{t.rotulo}</span>
            <div className="condicoes__lista" role="group" aria-label={t.rotulo}>
              {t.opcoes.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className="condicao condicao--poder"
                  aria-pressed={marcadas[t.id] === o.id}
                  onClick={() => setMarcadas({ ...marcadas, [t.id]: o.id })}
                >
                  {o.nome}
                </button>
              ))}
            </div>
            {marcada && <span className="suave">{marcada.resumo}</span>}
          </div>
        )
      })}
      <button type="button" className="botao botao--primario" disabled={trocas.some((t) => !marcadas[t.id])} onClick={entrar}>
        Entrar em fúria
      </button>
    </div>
  )
}
