import { SeletorGenero } from '../../../componentes/SeletorGenero'
import { CamposAparencia, CamposObjetivo, CamposPersonalidade } from '../../../componentes/CamposHistoria'
import { mecanicasRaciais } from '../../../../regras/dnd5e/motor/ficha'
import type { PropsBloco } from '../contexto'

export function BlocoProficiencias({ p, f, atualizar, jogando }: PropsBloco) {
  const racial = mecanicasRaciais(p)
  const tamanhos = [racial.raca, racial.subraca].flatMap((x) => x?.tamanhos ?? [])
  return (
    <dl className="definicoes">
      <dt>Armaduras</dt>
      <dd>{f.proficiencias.armaduras.join(', ')}</dd>
      <dt>Armas</dt>
      <dd>{f.proficiencias.armas.join(', ')}</dd>
      <dt>Ferramentas</dt>
      <dd>{f.proficiencias.ferramentas.join(', ')}</dd>
      <dt>Idiomas</dt>
      <dd>{f.proficiencias.idiomas.filter(Boolean).join(', ')}</dd>
      <dt>Sentidos</dt>
      <dd>
        {f.visaoNoEscuro ? `Visão no escuro ${f.visaoNoEscuro} m · ` : ''}Percepção passiva {f.percepcaoPassiva}
      </dd>
      <dt>Tamanho</dt>
      <dd>
        {tamanhos.length > 1 && !jogando ? (
          <select
            aria-label="Tamanho"
            value={f.tamanho}
            onChange={(e) => atualizar({ ...p, escolhasRaciais: { ...p.escolhasRaciais, tamanho: e.target.value as typeof f.tamanho } })}
          >
            {tamanhos.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        ) : (
          f.tamanho
        )}
      </dd>
      {f.resistenciasDano.length > 0 && (
        <>
          <dt>Resistências</dt>
          <dd>{f.resistenciasDano.join(', ')}</dd>
        </>
      )}
      {f.imunidadesDano.length > 0 && (
        <>
          <dt>Imunidades</dt>
          <dd>{f.imunidadesDano.join(', ')}</dd>
        </>
      )}
    </dl>
  )
}

export function BlocoObjetivo({ p, atualizar, jogando }: PropsBloco) {
  return (
    <CamposObjetivo
      soLeitura={jogando}
      historia={p.historia}
      aoMudar={(campo, valor) => atualizar({ ...p, historia: { ...p.historia, [campo]: valor } })}
    />
  )
}

export function BlocoAparencia({ p, atualizar, jogando }: PropsBloco) {
  return (
    <CamposAparencia
      soLeitura={jogando}
      historia={p.historia}
      aoMudar={(campo, valor) => atualizar({ ...p, historia: { ...p.historia, [campo]: valor } })}
    />
  )
}

export function BlocoPersonalidade({ p, atualizar, jogando }: PropsBloco) {
  return (
    <CamposPersonalidade
      soLeitura={jogando}
      personalidade={p.personalidade}
      aoMudar={(campo, valor) => atualizar({ ...p, personalidade: { ...p.personalidade, [campo]: valor } })}
    />
  )
}

export function BlocoAnotacoes({ p, atualizar }: PropsBloco) {
  return (
    <label className="campo">
      <span className="visualmente-oculto">Anotações</span>
      <textarea
        rows={8}
        value={p.anotacoes}
        placeholder="Nomes, pistas, dívidas, aliados…"
        onChange={(e) => atualizar({ ...p, anotacoes: e.target.value })}
      />
    </label>
  )
}

export function BlocoIdentidade({ p, atualizar }: PropsBloco) {
  return (
    <>
      <label className="campo">
        <span className="rotulo">Nome</span>
        <input
          defaultValue={p.nome}
          onBlur={(e) => e.target.value.trim() && e.target.value !== p.nome && atualizar({ ...p, nome: e.target.value.trim() })}
        />
      </label>
      <label className="campo">
        <span className="rotulo">Conceito</span>
        <input value={p.conceito} onChange={(e) => atualizar({ ...p, conceito: e.target.value })} />
      </label>
      <SeletorGenero valor={p.historia.genero} aoMudar={(v) => atualizar({ ...p, historia: { ...p.historia, genero: v } })} />
      <label className="campo">
        <span className="rotulo">Jogador</span>
        <input value={p.jogador} onChange={(e) => atualizar({ ...p, jogador: e.target.value })} />
      </label>
    </>
  )
}
