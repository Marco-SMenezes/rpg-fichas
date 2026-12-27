import { useState } from 'react'
import { lojaDaEdicao, custoDasCompras, type Compras, type ItemDaLoja } from '../../../regras/dnd5e/loja'
import { Contador } from '../../componentes/Contador'
import { formatarNumero } from '../../util'
import { Icone } from '../../componentes/Icone'
import type { Edicao } from '../../../regras/dnd5e/edicoes'
import { linhasDoItem } from './ItensComDescricao'

const GRUPOS = [
  ['arma', 'Armas'],
  ['armadura', 'Armaduras'],
  ['item', 'Equipamento'],
] as const

const SEM_ACENTO = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export const emPo = (pc: number) => `${formatarNumero(pc / 100)} po`

export const nomeNaLoja = (i: ItemDaLoja) => (i.lote > 1 ? `${i.nome} (${i.lote})` : i.nome)

/** Lista de compras do equipamento inicial: o que cabe no ouro pode ser somado; o resto fica travado. */
export function Loja({ edicao, ouro, compras, aoMudar }: { edicao: Edicao; ouro: number; compras: Compras; aoMudar: (compras: Compras) => void }) {
  const [grupo, setGrupo] = useState<ItemDaLoja['tipo']>('arma')
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState('')
  const resto = ouro * 100 - custoDasCompras(compras, edicao)
  const termo = SEM_ACENTO(busca.trim())
  const loja = lojaDaEdicao(edicao)
  const lista = loja.filter((i) => (termo ? SEM_ACENTO(i.nome).includes(termo) : i.tipo === grupo))
  const comprados = loja.filter((i) => (compras[i.id] ?? 0) > 0)

  const mudar = (id: string, n: number) => {
    const { [id]: _, ...outros } = compras
    aoMudar(n > 0 ? { ...outros, [id]: n } : outros)
  }

  return (
    <section className="bloco loja">
      <h3>Comprar equipamento</h3>
      <p className="numeros" aria-live="polite">
        <span className="rotulo">Ouro</span> {ouro} po · {resto < 0 ? `faltam ${emPo(-resto)}` : `sobram ${emPo(resto)}`}
      </p>
      {comprados.length > 0 && <p>{comprados.map((i) => `${nomeNaLoja(i)} × ${compras[i.id]}`).join(', ')}</p>}
      <div className="segmentos" role="group" aria-label="Tipo de item à venda">
        {GRUPOS.map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            aria-pressed={!termo && grupo === id}
            onClick={() => {
              setGrupo(id)
              setBusca('')
            }}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <label className="campo">
        <span className="rotulo">Buscar</span>
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Cimitarra, corda, tocha…"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <ul className="loja__lista">
        {lista.map((i) => {
          const n = compras[i.id] ?? 0
          return (
            <li key={i.id}>
              <button type="button" className="loja__item" aria-expanded={aberto === i.id} onClick={() => setAberto(aberto === i.id ? '' : i.id)}>
                <span>
                  {nomeNaLoja(i)} <span className="suave numeros">{emPo(i.precoPc)}</span>
                </span>
                <Icone nome="baixo" />
              </button>
              <Contador
                rotulo={`quantidade de ${i.nome}`}
                valor={n}
                min={0}
                max={n + Math.max(0, Math.floor(resto / i.precoPc))}
                aoMudar={(v) => mudar(i.id, v)}
              />
              {aberto === i.id && (
                <div className="busca-item__descricao loja__descricao">
                  {linhasDoItem(i.id, edicao).map((linha) => (
                    <p key={linha}>{linha}</p>
                  ))}
                </div>
              )}
            </li>
          )
        })}
        {lista.length === 0 && <li className="suave">Nada com esse nome.</li>}
      </ul>
    </section>
  )
}
