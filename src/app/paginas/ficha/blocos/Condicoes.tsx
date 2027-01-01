import { edicaoDaFicha } from '../../../../regras/dnd5e/edicoes'
import { CONDICOES, CONDICAO_POR_ID, EXAUSTAO, linhasDaExaustao } from '../../../../regras/dnd5e/dados/condicoes'
import { MAGIA_POR_ID } from '../../../../regras/dnd5e/dados/magias'
import { alternarCondicao, alternarEfeito, alternarPoder, definirExaustao, definirRegraDaExaustao, encerrarConcentracao, trocarEscolha, valorDoEfeito } from '../../../../regras/dnd5e/motor/progressao'
import { EFEITOS_ATIVOS } from '../../../../regras/dnd5e/dados/efeitosAtivos'
import { Contador } from '../../../componentes/Contador'
import { MenuDeAcoes } from '../../../componentes/MenuDeAcoes'
import type { PropsBloco } from '../contexto'

/** Concentração, exaustão e condições (LdJ p. 205, 291–293). */
export function BlocoCondicoes({ p, f, atualizar }: PropsBloco) {
  const ativas = p.estado.condicoes ?? []
  const exaustao = p.estado.exaustao ?? 0
  const regra = f.regraDaExaustao
  const concentracao = p.estado.concentracao
  const nomeConcentracao = concentracao ? (MAGIA_POR_ID[concentracao]?.nome ?? concentracao) : null

  return (
    <div className="condicoes">
      <div className="condicoes__linha">
        <span className="rotulo">Concentração</span>
        {nomeConcentracao ? (
          <div className="condicoes__concentracao">
            <strong>{nomeConcentracao}</strong>
            <button type="button" className="botao botao--fantasma" onClick={() => atualizar(encerrarConcentracao(p))}>
              Encerrar
            </button>
          </div>
        ) : (
          <span className="suave">Nenhuma. Ao conjurar uma magia de concentração, ela aparece aqui.</span>
        )}
      </div>

      <div className="condicoes__linha">
        <span className="rotulo">Exaustão ({regra === '2024' ? 'LdJ 2024' : 'LdJ p. 292'})</span>
        <div className="condicoes__exaustao">
          <Contador rotulo="nível de exaustão" valor={exaustao} min={0} max={6} aoMudar={(v) => atualizar(definirExaustao(p, v))} />
          <MenuDeAcoes
            rotulo="Regra da exaustão"
            alinhar="inicio"
            gatilho={{ texto: `Regras de ${regra}`, classe: 'condicoes__regra' }}
            acoes={(['2014', '2024'] as const).map((r) => ({ texto: `Regras de ${r}`, aoEscolher: () => atualizar(definirRegraDaExaustao(p, r)) }))}
          />
          {exaustao ? (
            <ul className="condicoes__efeitos">
              {linhasDaExaustao(exaustao, regra).map((linha) => (
                <li key={linha} className={linha === 'Morte.' ? 'exaustao-morte' : undefined}>
                  {linha}
                </li>
              ))}
            </ul>
          ) : (
            <span className="condicoes__sem suave">{EXAUSTAO[0]}</span>
          )}
        </div>
      </div>

      <div className="condicoes__linha">
        <span className="rotulo">Condições{edicaoDaFicha(p) === '2024' ? ' (LdJ24)' : ' (LdJ p. 291)'}</span>
        <div className="condicoes__lista" role="group" aria-label="Condições">
          {CONDICOES.map((c) => (
            <button
              key={c.id}
              type="button"
              className="condicao"
              aria-pressed={ativas.includes(c.id)}
              onClick={() => atualizar(alternarCondicao(p, c.id))}
            >
              {c.nome}
            </button>
          ))}
        </div>
      </div>

      <div className="condicoes__linha">
        <span className="rotulo">Efeitos ativos</span>
        <div className="condicoes__lista" role="group" aria-label="Efeitos ativos">
          {EFEITOS_ATIVOS.map((e) => (
            <button
              key={e.id}
              type="button"
              className="condicao"
              title={e.resumo}
              aria-pressed={(p.estado.efeitos ?? []).some((x) => x.id === e.id)}
              onClick={() => atualizar(alternarEfeito(p, e.id))}
            >
              {e.nome}
            </button>
          ))}
        </div>
        {f.efeitos.length > 0 && (
          <ul className="condicoes__ativas">
            {f.efeitos.map(({ def, valor }) => (
              <li key={def.id}>
                <strong>{def.nome}.</strong> {def.resumo}
                {def.valor && valor !== null && (
                  <label className="campo campo--linha">
                    <span className="rotulo">{def.valor.rotulo}</span>
                    <select value={valor} onChange={(e) => atualizar(valorDoEfeito(p, def.id, Number(e.target.value)))}>
                      {def.valor.opcoes.map((o) => (
                        <option key={o} value={o}>
                          {def.id === 'inspiracao-bardo' ? `d${o}` : `+${o}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {f.poderes.length > 0 && (
        <div className="condicoes__linha">
          <span className="rotulo">Poderes</span>
          <div className="condicoes__lista" role="group" aria-label="Poderes">
            {f.poderes.map((x) => (
              <button key={x.id} type="button" className="condicao condicao--poder" title={x.resumo} aria-pressed={x.ativo} onClick={() => atualizar(alternarPoder(p, x.id))}>
                {x.nome}
              </button>
            ))}
          </div>
          {f.poderes.some((x) => x.ativo) && (
            <ul className="condicoes__ativas">
              {f.poderes
                .filter((x) => x.ativo)
                .map((x) => (
                  <li key={x.id}>
                    <strong>{x.nome}.</strong> {x.resumo}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      {f.trocas.length > 0 && (
        <div className="condicoes__linha">
          <span className="rotulo">Escolhas que mudam no descanso</span>
          {f.trocas.map((t) => (
            <label key={t.id} className="campo campo--linha">
              <span className="rotulo">{t.rotulo}</span>
              <select value={t.valor} onChange={(e) => atualizar(trocarEscolha(p, t.id, e.target.value))}>
                {!t.valor && <option value="">Escolha…</option>}
                {t.opcoes.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nome}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {ativas.length > 0 && (
        <ul className="condicoes__ativas">
          {ativas.map((id) => {
            const c = CONDICAO_POR_ID[id]
            return c ? (
              <li key={id}>
                <strong>{c.nome}.</strong> {c.resumo} {edicaoDaFicha(p) !== '2024' && <span className="suave">(LdJ p. {c.pagina})</span>}
              </li>
            ) : null
          })}
        </ul>
      )}
    </div>
  )
}
