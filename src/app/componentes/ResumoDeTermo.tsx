import { useEffect, useState } from 'react'
import { montarIndice, type IndiceDeTermos, type Termo } from '../../anotacoes/termos'
import { CONDICAO_POR_ID, CONDICOES } from '../../regras/dnd5e/dados/condicoes'
import { MAGIA_POR_ID, MAGIAS } from '../../regras/dnd5e/dados/magias'
import { carregarSRD } from '../../regras/dnd5e/dados/monstros/srd'
import type { Monstro } from '../../regras/dnd5e/dados/monstros/tipos'
import { BlocoMonstro } from './BlocoMonstro'
import { Dialogo } from './Dialogo'

const TERMOS_FIXOS: Termo[] = [
  ...MAGIAS.map((m) => ({ tipo: 'magia' as const, id: m.id, nome: m.nome })),
  ...CONDICOES.map((c) => ({ tipo: 'condicao' as const, id: c.id, nome: c.nome })),
]

let indiceSemMonstros: IndiceDeTermos | null = null
let indiceCompleto: IndiceDeTermos | null = null

/** Magias e condições na hora; os monstros do SRD entram assim que o lote é baixado (uma vez só). */
export function useIndiceDeTermos(): IndiceDeTermos {
  const [indice, setIndice] = useState<IndiceDeTermos>(() => indiceCompleto ?? (indiceSemMonstros ??= montarIndice(TERMOS_FIXOS)))
  useEffect(() => {
    if (indiceCompleto) return
    let vivo = true
    carregarSRD()
      .then((monstros) => {
        indiceCompleto ??= montarIndice([...TERMOS_FIXOS, ...monstros.map((m) => ({ tipo: 'monstro' as const, id: m.id, nome: m.nome }))])
        if (vivo) setIndice(indiceCompleto)
      })
      .catch(() => {
        // Sem os monstros, magias e condições continuam valendo.
      })
    return () => {
      vivo = false
    }
  }, [])
  return indice
}

/** Janela com o resumo do livro para o termo que a pessoa tocou. */
export function ResumoDeTermo({ termo, aoFechar }: { termo: Termo | null; aoFechar: () => void }) {
  const [monstro, setMonstro] = useState<Monstro | null>(null)
  useEffect(() => {
    setMonstro(null)
    if (termo?.tipo !== 'monstro') return
    let vivo = true
    void carregarSRD().then((l) => vivo && setMonstro(l.find((m) => m.id === termo.id) ?? null))
    return () => {
      vivo = false
    }
  }, [termo])
  const magia = termo?.tipo === 'magia' ? MAGIA_POR_ID[termo.id] : undefined
  const condicao = termo?.tipo === 'condicao' ? CONDICAO_POR_ID[termo.id] : undefined
  return (
    <Dialogo aberto={!!termo} titulo={termo?.nome ?? ''} aoFechar={aoFechar} larga={termo?.tipo === 'monstro'}>
      {magia && (
        <div className="resumo-termo">
          <p className="suave">
            {magia.nivel === 0 ? 'Truque' : `${magia.nivel}º círculo`} de {magia.escola}
            {magia.ritual ? ' (ritual)' : ''}
          </p>
          <p>{magia.resumo}</p>
          <dl className="resumo-termo__dados">
            <dt>Tempo de conjuração</dt>
            <dd>{magia.tempo}</dd>
            <dt>Alcance</dt>
            <dd>{magia.alcance}</dd>
            <dt>Componentes</dt>
            <dd>{magia.componentes}</dd>
            <dt>Duração</dt>
            <dd>{magia.duracao}</dd>
          </dl>
          <p className="suave">Texto completo no Livro do Jogador, página {magia.pagina}.</p>
        </div>
      )}
      {condicao && (
        <div className="resumo-termo">
          <p>{condicao.resumo}</p>
          <p className="suave">Livro do Jogador, página {condicao.pagina}.</p>
        </div>
      )}
      {termo?.tipo === 'monstro' && (monstro ? <BlocoMonstro m={monstro} /> : <p className="suave">Carregando…</p>)}
    </Dialogo>
  )
}
