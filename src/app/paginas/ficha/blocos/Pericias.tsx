import { ATRIBUTOS, NOME_ATRIBUTO } from '../../../../regras/dnd5e/dados/atributos'
import { expressaoTeste, sinal } from '../../../../rolagem/rolagem'
import { useRolador } from '../../../componentes/Rolador'
import { useState } from 'react'
import { Icone } from '../../../componentes/Icone'
import { especializacoesDe, type FichaCalculada } from '../../../../regras/dnd5e/motor/ficha'
import { alternarEspecializacao, especializacoesDaClasse } from '../../../../regras/dnd5e/motor/progressao'
import { desvantagensPara, vantagensPara, type AlvoComDesvantagem } from '../../../../regras/dnd5e/motor/vantagens'
import type { PropsBloco } from '../contexto'

/** Setinha no fim da linha que abre, embaixo, de onde vem o bônus daquela perícia. */
function DeOndeVem({ nome, partes }: { nome: string; partes: FichaCalculada['partesDasFerramentas'] }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button type="button" className="pericia__seta" aria-expanded={aberto} aria-label={`De onde vem: ${nome}`} onClick={() => setAberto(!aberto)}>
        <Icone nome="baixo" />
      </button>
      {aberto && (
        <ul className="suave numeros pericia__partes">
          {partes.map((x) => (
            <li key={x.rotulo}>
              {sinal(x.valor)} {x.rotulo}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** Etiqueta curta da linha: "vant. contra veneno" ou "desv. Envenenado". Vazia quando não há nada. */
function EtiquetaDeVantagem({ f, alvo, fora = [] }: { f: FichaCalculada; alvo: AlvoComDesvantagem; fora?: string[] }) {
  const v = vantagensPara(f.vantagens, alvo)
  const d = desvantagensPara(f.desvantagens, alvo)
  const partes = [
    v.sempre.length ? 'vant. sempre' : '',
    ...v.condicionais.filter((x) => !fora.includes(x.contra!)).map((x) => `vant. contra ${x.contra}`),
    d.sempre.length ? `desv. ${[...new Set(d.sempre.map((x) => x.origem))].join(', ')}` : '',
    ...d.condicionais.map((x) => `desv. ${x.contra}`),
  ].filter(Boolean)
  if (partes.length === 0) return null
  return <span className="suave linha__vantagem">{partes.join('; ')}</span>
}

export function BlocoAtributos({ f }: PropsBloco) {
  const { rolarTeste } = useRolador()
  return (
    <ul className="atributos">
      {ATRIBUTOS.map(({ id, abrev, nome }) => {
        const a = f.atributosDeTeste[id]
        return (
          <li key={id}>
            <button
              type="button"
              className="atributo"
              onClick={() => rolarTeste(f, { em: 'teste', atributo: id }, expressaoTeste(a.modificador), `Teste de ${nome}`)}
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

export function BlocoResistencias({ p, f, atualizar }: PropsBloco) {
  const { rolarTeste } = useRolador()
  // Vantagem que vale para as seis (vant. contra enfeitiçado) aparece uma vez só, embaixo da lista.
  const repetidas = ATRIBUTOS.map(({ id }) => vantagensPara(f.vantagens, { em: 'resistencia', atributo: id }).condicionais.map((x) => x.contra!)).reduce(
    (comuns, daLinha) => comuns.filter((c) => daLinha.includes(c)),
  )
  const emTodas = [...new Set(repetidas)]
  return (
    <>
    {f.escolherResistenciaDoSamurai && (
      <label className="campo">
        <span className="rotulo">Resistência do samurai (7º nível)</span>
        <select
          value={p.escolhasDeClasse?.resistenciaSamurai ?? ''}
          onChange={(e) => atualizar({ ...p, escolhasDeClasse: { ...p.escolhasDeClasse, resistenciaSamurai: e.target.value } })}
        >
          <option value="">Escolha…</option>
          <option value="int">{NOME_ATRIBUTO.int}</option>
          <option value="car">{NOME_ATRIBUTO.car}</option>
        </select>
      </label>
    )}
    <ul className="linhas">
      {ATRIBUTOS.map(({ id }) => {
        const r = f.resistencias[id]
        const falha = f.falhasAutomaticas.find((x) => x.atributo === id)
        return (
          <li key={id}>
            <button
              type="button"
              className="linha"
              disabled={!!falha}
              onClick={() => rolarTeste(f, { em: 'resistencia', atributo: id }, expressaoTeste(r.bonus), `Resistência de ${NOME_ATRIBUTO[id]}${id === 'des' && f.evasao ? ' (Evasão: passou, nenhum dano; falhou, metade)' : ''}`)}
            >
              <span className={`marca ${r.proficiente ? 'marca--cheia' : ''}`} aria-hidden="true" />
              <span className="linha__nome">
                {NOME_ATRIBUTO[id]} <EtiquetaDeVantagem f={f} alvo={{ em: 'resistencia', atributo: id }} fora={emTodas} />
              </span>
              {r.proficiente && <span className="visualmente-oculto">(proficiente)</span>}
              <span className="linha__valor numeros">{falha ? 'falha' : sinal(r.bonus)}</span>
              {falha && <span className="visualmente-oculto">Falha automática: {falha.origem}</span>}
            </button>
          </li>
        )
      })}
    </ul>
    {emTodas.length > 0 && <p className="campo__ajuda">Em todas: {emTodas.map((c) => `vant. contra ${c}`).join('; ')}.</p>}
    </>
  )
}

export function BlocoPericias({ p, f, atualizar, jogando }: PropsBloco) {
  const { rolar, rolarTeste } = useRolador()
  const [marcando, setEditando] = useState(false)
  const editando = marcando && !jogando
  const limite = especializacoesDaClasse(p)
  const usadas = p.especializacoes.length
  const deFora = especializacoesDe(p)
  // Só mostra o ajuste para quem tem Especialização na classe ou já marcou alguma.
  const podeAjustar = limite > 0 || usadas > 0
  return (
    <>
      <p className="nota">Os bônus já estão somados (atributo e proficiência).</p>
      <p className="suave numeros">Percepção passiva {f.percepcaoPassiva}</p>
      <ul className="linhas">
        {f.pericias.map((x) => (
          <li key={x.id} className={editando ? 'pericia linha--com-controle' : 'pericia'}>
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
            <button type="button" className="linha" onClick={() => rolarTeste(f, { em: 'teste', atributo: x.atributo, pericia: x.id }, expressaoTeste(x.bonus), x.nome)}>
              <span
                className={`marca ${x.grau >= 1 ? 'marca--cheia' : ''} ${x.grau === 2 ? 'marca--dupla' : ''}`}
                aria-hidden="true"
              />
              <span className="linha__nome">
                {x.nome} <span className="suave pericia__atributo">“{NOME_ATRIBUTO[x.atributo].toLowerCase()}”</span>{' '}
                <EtiquetaDeVantagem f={f} alvo={{ em: 'teste', atributo: x.atributo, pericia: x.id }} />
              </span>
              {x.grau > 0 && <span className="visualmente-oculto">{x.grau === 2 ? '(especialização)' : '(proficiente)'}</span>}
              <span className="linha__valor numeros">{sinal(x.bonus)}</span>
            </button>
            <DeOndeVem nome={x.nome} partes={x.partes} />
          </li>
        ))}
        {f.ferramentasDeLadrao !== null && (
          <li className={editando ? 'pericia linha--com-controle' : 'pericia'}>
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
              onClick={() => {
                // Talento Confiável vale para ferramenta com proficiência, e o Sortudo do halfling para qualquer teste.
                const confiavel = f.habilidades.some((h) => h.nome === 'Talento Confiável')
                rolar(expressaoTeste(f.ferramentasDeLadrao!), { rotulo: 'Ferramentas de ladrão', sortudo: f.sortudo, minimoNoD20: confiavel ? 10 : undefined })
              }}
            >
              <span className={`marca marca--cheia ${p.especializacoes.includes('ferramentasDeLadrao') ? 'marca--dupla' : ''}`} aria-hidden="true" />
              <span className="linha__nome">
                Ferramentas de ladrão <span className="suave pericia__atributo">“destreza”</span>
              </span>
              <span className="linha__valor numeros">{sinal(f.ferramentasDeLadrao)}</span>
            </button>
            <DeOndeVem nome="Ferramentas de ladrão" partes={f.partesDasFerramentas} />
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
        <div className="pericias__ajuste so-edicao">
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
