import { useState } from 'react'
import { ARMADURAS, ARMAS, ITENS, buscarItem, existeNaEdicao, itemDaEdicao } from '../../../../regras/dnd5e/dados/equipamento'
import { itensDoCatalogo, novoId } from '../../../../regras/dnd5e/motor/criacao'
import type { ItemInventario, ItemMagico, Personagem, Raridade } from '../../../../regras/dnd5e/tipos'
import { Contador } from '../../../componentes/Contador'
import { Dialogo } from '../../../componentes/Dialogo'
import { Icone } from '../../../componentes/Icone'
import { formatarNumero } from '../../../util'
import type { PropsBloco } from '../contexto'
import { edicaoDaFicha } from '../../../../regras/dnd5e/edicoes'
import { descricaoDoItem } from './descricaoDoItem'

const MOEDAS = [
  ['pc', 'PC', 'cobre'],
  ['pp', 'PP', 'prata'],
  ['pe', 'PE', 'electro'],
  ['po', 'PO', 'ouro'],
  ['pl', 'PL', 'platina'],
] as const

const RARIDADES: [Raridade, string][] = [
  ['comum', 'Comum'],
  ['incomum', 'Incomum'],
  ['raro', 'Raro'],
  ['muitoRaro', 'Muito raro'],
  ['lendario', 'Lendário'],
  ['artefato', 'Artefato'],
]
function pesoDentro(inventario: ItemInventario[], uid: string): number {
  return Math.round(inventario.filter((x) => x.dentroDe === uid).reduce((n, x) => n + x.peso * x.quantidade, 0) * 100) / 100
}

const MAGICO_PADRAO: ItemMagico = { raridade: 'incomum', sintonia: false, sintonizado: false, bonus: 0 }

export function BlocoCarga({ f, p, atualizar }: PropsBloco) {
  const percentual = Math.min(100, (f.carga.peso / f.carga.capacidade) * 100)
  return (
    <>
      <p className="numeros carga__valor">
        <strong>{formatarNumero(f.carga.peso)}</strong> / {formatarNumero(f.carga.capacidade)} kg
      </p>
      <div className="medidor" aria-hidden="true">
        <span style={{ inlineSize: `${percentual}%` }} className={percentual >= 100 ? 'medidor--cheio' : ''} />
      </div>
      {(f.sintonia.usados > 0 || p.inventario.some((i) => i.magico?.sintonia)) && (
        <p className="numeros">
          Sintonia: <strong>{f.sintonia.usados}</strong> / {f.sintonia.limite}
        </p>
      )}
      <label className="alternar so-edicao">
        <input type="checkbox" checked={!!p.cargaVariante} onChange={(e) => atualizar({ ...p, cargaVariante: e.target.checked })} />
        Carga variante
      </label>
      {p.cargaVariante && (
        <p className="numeros">
          {f.carga.faixa === 'normal' ? 'Carga normal' : f.carga.faixa === 'sobrecarregado' ? 'Sobrecarregado' : 'Muito sobrecarregado'}
          <span className="suave">
            {' '}
            · a partir de {formatarNumero(f.carga.limites.sobrecarregado)} e {formatarNumero(f.carga.limites.muito)} kg
          </span>
        </p>
      )}
      <p className="campo__ajuda numeros">Força × 7,5 kg. Arrastar ou levantar: até {formatarNumero(f.carga.arrastar)} kg (LdJ p. 178).</p>
    </>
  )
}

export function BlocoMoedas({ p, atualizar }: PropsBloco) {
  return (
    <div className="moedas">
      {MOEDAS.map(([id, abrev, nome]) => (
        <label key={id} className="campo">
          <span className="rotulo" title={nome}>
            {abrev}
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={p.moedas[id]}
            onChange={(e) => atualizar({ ...p, moedas: { ...p.moedas, [id]: Math.max(0, Number(e.target.value) || 0) } })}
            className="numeros"
            aria-label={`Peças de ${nome}`}
          />
        </label>
      ))}
    </div>
  )
}

export function BlocoItens({ p, atualizar }: PropsBloco) {
  const [adicionando, setAdicionando] = useState(false)
  const mudarItem = (uid: string, parcial: Partial<ItemInventario>) =>
    atualizar({ ...p, inventario: p.inventario.map((i) => (i.uid === uid ? { ...i, ...parcial } : i)) })
  const remover = (uid: string) =>
    atualizar({ ...p, inventario: p.inventario.filter((i) => i.uid !== uid).map((i) => (i.dentroDe === uid ? { ...i, dentroDe: undefined } : i)) })
  const recipientes = p.inventario.filter((i) => i.recipiente)
  const ordenados = [
    ...p.inventario
      .filter((i) => !i.dentroDe || !recipientes.some((r) => r.uid === i.dentroDe))
      .flatMap((i) => [i, ...p.inventario.filter((x) => x.dentroDe === i.uid)]),
  ]

  return (
    <>
      <button type="button" className="botao itens__novo so-edicao" onClick={() => setAdicionando(true)}>
        <Icone nome="mais" />
        Adicionar item
      </button>
      <ul className="itens">
        {ordenados.map((i) => {
          const catalogo = i.itemId ? buscarItem(i.itemId) : undefined
          const equipavel = catalogo?.tipo === 'armadura'
          const eArma = catalogo?.tipo === 'arma' || !!i.arma
          return (
            <li key={i.uid} className={`item${i.dentroDe ? ' item--dentro' : ''}`}>
              <div className="item__principal">
                <span className="item__nome">{i.nome}</span>
                {i.recipiente && (
                  <span className="suave numeros">
                    Guardado: {formatarNumero(pesoDentro(p.inventario, i.uid))} / {formatarNumero(i.recipiente.capacidade)} kg
                    {i.recipiente.semPeso ? ' · conteúdo sem peso' : ''}
                  </span>
                )}
                {i.magico && (
                  <span className="suave">
                    {RARIDADES.find(([id]) => id === i.magico!.raridade)?.[1]}
                    {i.magico.bonus ? ` · ${i.magico.bonus > 0 ? '+' : ''}${i.magico.bonus}` : ''}
                    {i.magico.sintonia ? (i.magico.sintonizado ? ' · sintonizado' : ' · exige sintonia') : ''}
                  </span>
                )}
                <span className="suave numeros">{i.peso ? `${formatarNumero(i.peso * i.quantidade)} kg` : '—'}</span>
              </div>
              <div className="item__quantidade">
                <Contador rotulo={`quantidade de ${i.nome}`} valor={i.quantidade} min={0} aoMudar={(v) => mudarItem(i.uid, { quantidade: v })} />
              </div>
              <button
                type="button"
                className="botao botao--fantasma botao--icone item__remover so-edicao"
                onClick={() => remover(i.uid)}
                aria-label={`Remover ${i.nome}`}
              >
                <Icone nome="lixo" />
              </button>
              {i.cargas && (
                <div className="item__cargas">
                  <span className="suave">Cargas</span>
                  <Contador
                    rotulo={`cargas de ${i.nome}`}
                    valor={i.cargas.atual}
                    min={0}
                    max={i.cargas.maximo}
                    aoMudar={(v) => mudarItem(i.uid, { cargas: { ...i.cargas!, atual: v } })}
                  />
                </div>
              )}
              {(equipavel || eArma) && (
                <div className="item__uso">
                  {equipavel && (
                    <label className="alternar">
                      <input type="checkbox" checked={i.equipado} onChange={(e) => mudarItem(i.uid, { equipado: e.target.checked })} />
                      Vestindo
                    </label>
                  )}
                  {eArma && (
                    <label className="alternar">
                      <input type="checkbox" checked={!i.guardado} onChange={(e) => mudarItem(i.uid, { guardado: !e.target.checked })} />
                      Em uso
                    </label>
                  )}
                </div>
              )}
              <details className="item__notas" open={!!i.notas || !!i.magico || !!i.recipiente}>
                <summary>Descrição e mais</summary>
                {i.itemId && (
                  <div className="item__descricao">
                    {descricaoDoItem(i.itemId, edicaoDaFicha(p)).map((linha) => (
                      <p key={linha}>{linha}</p>
                    ))}
                  </div>
                )}
                <label className="alternar so-edicao">
                  <input
                    type="checkbox"
                    checked={!!i.magico}
                    onChange={(e) => mudarItem(i.uid, { magico: e.target.checked ? { ...MAGICO_PADRAO } : undefined })}
                  />
                  Item mágico
                </label>
                <div className="item__magico">
                  <label className="alternar so-edicao">
                    <input
                      type="checkbox"
                      checked={!!i.cargas}
                      onChange={(e) => mudarItem(i.uid, { cargas: e.target.checked ? { atual: 1, maximo: 1 } : undefined })}
                    />
                    Tem cargas
                  </label>
                  {i.cargas && (
                    <label className="campo so-edicao">
                      <span className="rotulo">Máximo de cargas</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={i.cargas.maximo}
                        onChange={(e) => {
                          const maximo = Math.max(1, Number(e.target.value) || 1)
                          mudarItem(i.uid, { cargas: { atual: Math.min(i.cargas!.atual, maximo), maximo } })
                        }}
                        className="numeros"
                      />
                    </label>
                  )}
                  {i.cargas && (
                    <button type="button" className="botao" onClick={() => mudarItem(i.uid, { cargas: { ...i.cargas!, atual: i.cargas!.maximo } })}>
                      Recarregar
                    </button>
                  )}
                  <label className="alternar so-edicao">
                    <input
                      type="checkbox"
                      checked={!!i.recipiente}
                      onChange={(e) => mudarItem(i.uid, { recipiente: e.target.checked ? { capacidade: 15, semPeso: false } : undefined })}
                    />
                    Guarda outros itens
                  </label>
                  {i.recipiente && (
                    <>
                      <label className="campo so-edicao">
                        <span className="rotulo">Capacidade (kg)</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          value={i.recipiente.capacidade}
                          onChange={(e) =>
                            mudarItem(i.uid, { recipiente: { ...i.recipiente!, capacidade: Math.max(0, Number(e.target.value) || 0) } })
                          }
                          className="numeros"
                        />
                      </label>
                      <label className="alternar so-edicao">
                        <input
                          type="checkbox"
                          checked={i.recipiente.semPeso}
                          onChange={(e) => mudarItem(i.uid, { recipiente: { ...i.recipiente!, semPeso: e.target.checked } })}
                        />
                        Conteúdo sem peso
                      </label>
                    </>
                  )}
                  {!i.recipiente && recipientes.length > 0 && (
                    <label className="campo">
                      <span className="rotulo">Guardado em</span>
                      <select value={i.dentroDe ?? ''} onChange={(e) => mudarItem(i.uid, { dentroDe: e.target.value || undefined })}>
                        <option value="">Comigo</option>
                        {recipientes.map((r) => (
                          <option key={r.uid} value={r.uid}>
                            {r.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                {i.magico && (
                  <div className="item__magico">
                    <label className="campo so-edicao">
                      <span className="rotulo">Raridade</span>
                      <select
                        value={i.magico.raridade}
                        onChange={(e) => mudarItem(i.uid, { magico: { ...i.magico!, raridade: e.target.value as Raridade } })}
                      >
                        {RARIDADES.map(([id, nome]) => (
                          <option key={id} value={id}>
                            {nome}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="campo so-edicao">
                      <span className="rotulo">Bônus (+N)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={5}
                        value={i.magico.bonus}
                        onChange={(e) => mudarItem(i.uid, { magico: { ...i.magico!, bonus: Math.min(5, Math.max(0, Number(e.target.value) || 0)) } })}
                        className="numeros"
                      />
                    </label>
                    <label className="alternar so-edicao">
                      <input
                        type="checkbox"
                        checked={i.magico.sintonia}
                        onChange={(e) =>
                          mudarItem(i.uid, {
                            magico: { ...i.magico!, sintonia: e.target.checked, sintonizado: e.target.checked && i.magico!.sintonizado },
                          })
                        }
                      />
                      Exige sintonia
                    </label>
                    {i.magico.sintonia && (
                      <label className="alternar">
                        <input
                          type="checkbox"
                          checked={i.magico.sintonizado}
                          onChange={(e) => mudarItem(i.uid, { magico: { ...i.magico!, sintonizado: e.target.checked } })}
                        />
                        Sintonizado
                      </label>
                    )}
                  </div>
                )}
                <textarea
                  value={i.notas}
                  onChange={(e) => mudarItem(i.uid, { notas: e.target.value })}
                  rows={2}
                  aria-label={`Notas de ${i.nome}`}
                  placeholder="Propriedades, quem deu, onde guarda…"
                />
              </details>
            </li>
          )
        })}
      </ul>
      <DialogoAdicionar aberto={adicionando} aoFechar={() => setAdicionando(false)} p={p} atualizar={atualizar} />
    </>
  )
}

const SEM_ACENTO = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const GRUPOS = [
  ['todos', 'Tudo'],
  ['arma', 'Armas'],
  ['armadura', 'Armaduras'],
  ['item', 'Equipamento'],
] as const

const CATALOGO_LISTA = [...ARMAS, ...ARMADURAS, ...ITENS].map((c) => ({ id: c.id, so: 'so' in c ? c.so : undefined }))

function DialogoAdicionar({
  aberto,
  aoFechar,
  p,
  atualizar,
}: {
  aberto: boolean
  aoFechar: () => void
  p: Personagem
  atualizar: (p: Personagem) => void
}) {
  const [itemId, setItemId] = useState('')
  const [busca, setBusca] = useState('')
  const [grupo, setGrupo] = useState<(typeof GRUPOS)[number][0]>('todos')
  const [proprio, setProprio] = useState(false)
  const [nome, setNome] = useState('')
  const [peso, setPeso] = useState('')
  const [erro, setErro] = useState('')

  const termo = SEM_ACENTO(busca.trim())
  const edicao = edicaoDaFicha(p)
  const catalogo = CATALOGO_LISTA.filter((c) => existeNaEdicao(c, edicao)).map((c) => {
    const i = itemDaEdicao(buscarItem(c.id)!, edicao)
    return { id: i.id, nome: i.nome, tipo: i.tipo, busca: SEM_ACENTO(i.nome) }
  })
  const resultados = catalogo.filter((c) => (grupo === 'todos' || c.tipo === grupo) && (!termo || c.busca.includes(termo)))

  const adicionar = () => {
    let novo: ItemInventario
    if (!proprio && resultados.some((c) => c.id === itemId)) {
      novo = itensDoCatalogo([{ itemId, quantidade: 1 }], edicao)[0]!
      novo.equipado = false
    } else if (proprio && nome.trim()) {
      novo = {
        uid: novoId('item'),
        itemId: null,
        nome: nome.trim(),
        quantidade: 1,
        peso: Math.max(0, Number(peso.replace(',', '.')) || 0),
        equipado: false,
        notas: '',
      }
    } else {
      setErro(proprio ? 'Escreva um nome para o item.' : 'Toque num item da lista ou crie um item próprio.')
      return
    }
    atualizar({ ...p, inventario: [...p.inventario, novo] })
    setItemId('')
    setBusca('')
    setNome('')
    setPeso('')
    setProprio(false)
    setErro('')
    aoFechar()
  }

  return (
    <Dialogo
      aberto={aberto}
      titulo="Adicionar item"
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao busca-item__proprio" aria-pressed={proprio} onClick={() => setProprio(!proprio)}>
            Item próprio
          </button>
          <button type="button" className="botao botao--primario" onClick={adicionar}>
            Adicionar
          </button>
        </>
      }
    >
      <div className="busca-item__abas" role="group" aria-label="Tipo de item">
        {GRUPOS.map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            className="botao"
            aria-pressed={!proprio && grupo === id}
            onClick={() => {
              setProprio(false)
              setGrupo(id)
            }}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {proprio ? (
        <>
          <label className="campo">
            <span className="rotulo">Nome</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Mapa da cripta…" autoComplete="off" />
          </label>
          <label className="campo">
            <span className="rotulo">Peso (kg)</span>
            <input value={peso} onChange={(e) => setPeso(e.target.value)} inputMode="decimal" placeholder="0,5…" autoComplete="off" />
          </label>
        </>
      ) : (
        <>
          <label className="campo">
            <span className="rotulo">Buscar</span>
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Espada, corda, tocha…"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <ul className="busca-item__lista">
            {resultados.map((c) => {
              const aberto = itemId === c.id
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-expanded={aberto}
                    onClick={(e) => {
                      setItemId(aberto ? '' : c.id)
                      setErro('')
                      const linha = e.currentTarget.parentElement
                      if (!aberto) requestAnimationFrame(() => linha?.scrollIntoView({ block: 'nearest' }))
                    }}
                  >
                    {c.nome}
                    <Icone nome="baixo" />
                  </button>
                  {/* fica sempre na página, para a altura poder animar também ao fechar */}
                  <div
                    className="busca-item__gaveta"
                    data-aberto={aberto || undefined}
                    onTransitionEnd={(e) => aberto && e.currentTarget.parentElement?.scrollIntoView({ block: 'nearest' })}
                  >
                    <div>
                      <div className="busca-item__descricao">
                        {descricaoDoItem(c.id, edicaoDaFicha(p)).map((linha) => (
                          <p key={linha}>{linha}</p>
                        ))}
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
            {resultados.length === 0 && <li className="suave">Nada com esse nome.</li>}
          </ul>
        </>
      )}
      <p className="aviso-campo" role="alert">
        {erro}
      </p>
    </Dialogo>
  )
}
