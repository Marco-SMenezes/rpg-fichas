import { ATRIBUTOS, NOME_ATRIBUTO } from '../../../../regras/dnd5e/dados/atributos'
import { expressaoTeste, sinal } from '../../../../rolagem/rolagem'
import { useRolador } from '../../../componentes/Rolador'
import { useState } from 'react'
import { especializacoesDe } from '../../../../regras/dnd5e/motor/ficha'
import { alternarEspecializacao, especializacoesDaClasse } from '../../../../regras/dnd5e/motor/progressao'
import { vantagensPara, type AlvoDeRolagem, type VantagemAtiva } from '../../../../regras/dnd5e/motor/vantagens'
import type { PropsBloco } from '../contexto'

/** Etiqueta curta da linha: "vant. contra veneno". Vazia quando não há vantagem. */
function EtiquetaDeVantagem({ lista, alvo }: { lista: VantagemAtiva[]; alvo: AlvoDeRolagem }) {
  const { sempre, condicionais } = vantagensPara(lista, alvo)
  const textos = [...sempre.map(() => 'vantagem'), ...condicionais.map((v) => `contra ${v.contra}`)]
  if (textos.length === 0) return null
  return <span className="suave linha__vantagem">vant. {textos.join('; ').replace(/^vantagem$/, 'sempre')}</span>
}

export function BlocoAtributos({ f }: PropsBloco) {
  const { rolarTeste } = useRolador()
  return (
    <ul className="atributos">
      {ATRIBUTOS.map(({ id, abrev, nome }) => {
        const a = f.atributos[id]
        return (
          <li key={id}>
            <button
              type="button"
              className="atributo"
              onClick={() => rolarTeste(f.vantagens, { em: 'teste', atributo: id }, expressaoTeste(a.modificador), `Teste de ${nome}`)}
              aria-label={`${nome} ${a.valor}, modificador ${sinal(a.modificador)}. Rolar teste.`}
            >
              <span className="rotulo">{abrev}</span>
              <span className="atributo__mod numeros">{sinal(a.modificador)}</span>
              <span className="atributo__valor numeros">{a.valor}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function BlocoResistencias({ f }: PropsBloco) {
  const { rolarTeste } = useRolador()
  return (
    <ul className="linhas">
      {ATRIBUTOS.map(({ id }) => {
        const r = f.resistencias[id]
        return (
          <li key={id}>
            <button
              type="button"
              className="linha"
              onClick={() => rolarTeste(f.vantagens, { em: 'resistencia', atributo: id }, expressaoTeste(r.bonus), `Resistência de ${NOME_ATRIBUTO[id]}`)}
            >
              <span className={`marca ${r.proficiente ? 'marca--cheia' : ''}`} aria-hidden="true" />
              <span className="linha__nome">
                {NOME_ATRIBUTO[id]} <EtiquetaDeVantagem lista={f.vantagens} alvo={{ em: 'resistencia', atributo: id }} />
              </span>
              {r.proficiente && <span className="visualmente-oculto">(proficiente)</span>}
              <span className="linha__valor numeros">{sinal(r.bonus)}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function BlocoPericias({ p, f, atualizar }: PropsBloco) {
  const { rolar, rolarTeste } = useRolador()
  const [editando, setEditando] = useState(false)
  const limite = especializacoesDaClasse(p)
  const usadas = p.especializacoes.length
  const deFora = especializacoesDe(p)
  // Só mostra o ajuste para quem tem Especialização na classe ou já marcou alguma.
  const podeAjustar = limite > 0 || usadas > 0
  return (
    <>
      <p className="suave numeros">Percepção passiva {f.percepcaoPassiva}</p>
      <ul className="linhas">
        {f.pericias.map((x) => (
          <li key={x.id} className={editando ? 'linha--com-controle' : undefined}>
            {editando && x.grau > 0 && (
              <label className="linha__controle">
                <input
                  type="checkbox"
                  checked={p.especializacoes.includes(x.id)}
                  disabled={deFora.has(x.id) && !p.especializacoes.includes(x.id)}
                  onChange={() => atualizar(alternarEspecializacao(p, x.id))}
                />
                <span className="visualmente-oculto">Especialização em {x.nome}</span>
              </label>
            )}
            <button type="button" className="linha" onClick={() => rolarTeste(f.vantagens, { em: 'teste', atributo: x.atributo, pericia: x.id }, expressaoTeste(x.bonus), x.nome)}>
              <span
                className={`marca ${x.grau >= 1 ? 'marca--cheia' : ''} ${x.grau === 2 ? 'marca--dupla' : ''}`}
                aria-hidden="true"
              />
              <span className="linha__nome">
                {x.nome} <span className="suave">{ATRIBUTOS.find((a) => a.id === x.atributo)!.abrev.toLowerCase()}</span>{' '}
                <EtiquetaDeVantagem lista={f.vantagens} alvo={{ em: 'teste', atributo: x.atributo, pericia: x.id }} />
              </span>
              {x.grau > 0 && <span className="visualmente-oculto">{x.grau === 2 ? '(especialização)' : '(proficiente)'}</span>}
              <span className="linha__valor numeros">{sinal(x.bonus)}</span>
            </button>
          </li>
        ))}
        {f.ferramentasDeLadrao !== null && (
          <li className={editando ? 'linha--com-controle' : undefined}>
            {editando && (
              <label className="linha__controle">
                <input
                  type="checkbox"
                  checked={p.especializacoes.includes('ferramentasDeLadrao')}
                  onChange={() => atualizar(alternarEspecializacao(p, 'ferramentasDeLadrao'))}
                />
                <span className="visualmente-oculto">Especialização em ferramentas de ladrão</span>
              </label>
            )}
            <button
              type="button"
              className="linha"
              onClick={() => rolar(expressaoTeste(f.ferramentasDeLadrao!), { rotulo: 'Ferramentas de ladrão' })}
            >
              <span className="marca marca--cheia" aria-hidden="true" />
              <span className="linha__nome">
                Ferramentas de ladrão <span className="suave">des</span>
              </span>
              <span className="linha__valor numeros">{sinal(f.ferramentasDeLadrao)}</span>
            </button>
          </li>
        )}
      </ul>
      <p className="campo__ajuda pericias__legenda">
        <span>
          <span className="marca marca--cheia" aria-hidden="true" /> proficiente
        </span>
        <span>
          <span className="marca marca--cheia marca--dupla" aria-hidden="true" /> especialização
        </span>
      </p>
      {podeAjustar && (
        <div className="pericias__ajuste">
          <button type="button" className="botao botao--fantasma" aria-pressed={editando} onClick={() => setEditando(!editando)}>
            {editando ? 'Concluir especialização' : 'Marcar especialização'}
          </button>
          {editando && (
            <p className="campo__ajuda">
              Marque a caixa nas perícias em que o personagem tem Especialização (só vale para as que ele já domina). A classe dá {limite}{' '}
              até este nível; marcadas: {usadas}.
            </p>
          )}
          {usadas > limite && (
            <p className="campo__ajuda" role="status">
              Atenção: há mais Especializações marcadas ({usadas}) do que a classe dá até este nível ({limite}).
            </p>
          )}
        </div>
      )}
    </>
  )
}
