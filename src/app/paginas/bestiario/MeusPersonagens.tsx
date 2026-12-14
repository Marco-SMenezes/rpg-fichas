import { useMemo, useRef, useState } from 'react'
import { gerarBloco, opcoesDaEdicao, sortearPedido, type PedidoDePersonagem } from '../../../bestiario/fichaDoMestre'
import { criarDeModelo, MODELOS, ORIGENS_DE_NOME } from '../../../bestiario/gerador'
import { exportarMonstros, importarMonstros, meusMonstros, useMeusMonstros } from '../../../bestiario/meus'
import { PAPEIS, type PapelDePersonagem } from '../../../bestiario/papeis'
import type { Edicao } from '../../../regras/dnd5e/edicoes'
import { obterRaca } from '../../../regras/dnd5e/dados'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { Topo } from '../../componentes/Topo'
import { caminho, irPara } from '../../rotas'
import { baixarArquivo } from '../../util'
import { useMonstrosSRD } from '../Guia'
import { SeletorDeMonstro } from './Bestiario'

const sortear = <T,>(lista: readonly T[]): T => lista[Math.floor(Math.random() * lista.length)]!

function PorModelo({ papel }: { papel: PapelDePersonagem }) {
  const { lista, erro } = useMonstrosSRD()
  const [modeloId, setModeloId] = useState('srd-commoner')
  const [origem, setOrigem] = useState(ORIGENS_DE_NOME[0]!.id)
  const [sobrenome, setSobrenome] = useState(true)
  const [rolar, setRolar] = useState(false)
  const modelos = useMemo(() => MODELOS.map((m) => ({ ...m, monstro: lista?.find((x) => x.id === m.id) })).filter((m) => m.monstro), [lista])
  const grupos = useMemo(() => [...new Set(modelos.map((m) => m.grupo))], [modelos])

  function criar(id: string, o: typeof origem, p: PapelDePersonagem) {
    const modelo = modelos.find((m) => m.id === id)?.monstro
    if (!modelo) return
    irPara(caminho.monstro(meusMonstros.salvar(criarDeModelo(modelo, p, o, Math.random, { comSobrenome: sobrenome, rolarVida: rolar })).id))
  }

  return (
    <>
      {erro && <p className="aviso">{erro}</p>}
      {!lista && !erro && <p className="suave">Carregando modelos…</p>}
      {lista && (
        <form
          className="bloco"
          onSubmit={(e) => {
            e.preventDefault()
            criar(modeloId, origem, papel)
          }}
        >
          <label className="campo">
            <span className="rotulo">Modelo</span>
            <select value={modeloId} onChange={(e) => setModeloId(e.target.value)}>
              {grupos.map((g) => (
                <optgroup key={g} label={g}>
                  {modelos
                    .filter((m) => m.grupo === g)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.monstro!.nome} · ND {m.monstro!.nd}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="campo">
            <span className="rotulo">Origem do nome</span>
            <select value={origem} onChange={(e) => setOrigem(e.target.value as typeof origem)}>
              {ORIGENS_DE_NOME.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="alternar">
            <input type="checkbox" checked={sobrenome} onChange={(e) => setSobrenome(e.target.checked)} />
            <span>Com sobrenome</span>
          </label>
          <label className="alternar">
            <input type="checkbox" checked={rolar} onChange={(e) => setRolar(e.target.checked)} />
            <span>Rolar os dados de vida (em vez da média)</span>
          </label>
          <div className="acoes">
            <button type="button" className="botao" onClick={() => criar(sortear(modelos).id, sortear(ORIGENS_DE_NOME).id, papel)}>
              <Icone nome="d20" />
              Tudo aleatório
            </button>
            <button type="submit" className="botao botao--primario">
              Criar
            </button>
          </div>
        </form>
      )}
    </>
  )
}

const D20 = ({ rotulo, aoClicar }: { rotulo: string; aoClicar: () => void }) => (
  <button
    type="button"
    className="botao botao--fantasma botao--icone"
    aria-label={`Sortear ${rotulo}`}
    title={`Sortear ${rotulo}`}
    onClick={aoClicar}
  >
    <Icone nome="d20" tamanho={16} />
  </button>
)

function PorMotor({ papel }: { papel: PapelDePersonagem }) {
  const [edicao, setEdicao] = useState<Edicao>('2014')
  const tem2024 = opcoesDaEdicao('2024').classes.length > 0
  const o = opcoesDaEdicao(edicao)
  const [pedido, setPedido] = useState<PedidoDePersonagem>(() => sortearPedido({ edicao: '2014', nivel: 3 }, Math.random))
  const [sobrenome, setSobrenome] = useState(true)
  const raca = o.racas.find((r) => r.id === pedido.racaId) ?? o.racas[0]
  const mudar = (parte: Partial<PedidoDePersonagem>) => setPedido((p) => ({ ...p, ...parte }))
  const trocarEdicao = (e: Edicao) => {
    setEdicao(e)
    setPedido((p) => sortearPedido({ edicao: e, nivel: p.nivel, nome: p.nome }, Math.random))
  }
  const sortearRaca = () => {
    const r = sortear(o.racas)
    mudar({ racaId: r.id, subracaId: r.subracas.length ? sortear(r.subracas).id : null })
  }
  const criar = (p: PedidoDePersonagem) => irPara(caminho.monstro(meusMonstros.salvar(gerarBloco(p, papel, Math.random, sobrenome)).id))
  const nivel = (v: number) => mudar({ nivel: Math.max(1, Math.min(20, Math.trunc(v) || 1)) })
  const campo = (rotulo: string, valor: string, opcoes: { id: string; nome: string }[], aoMudar: (v: string) => void, sortearEste?: () => void) => (
    <div className="campo">
      <span className="rotulo editor-monstro__rotulo-atributo">
        {rotulo}
        {sortearEste && <D20 rotulo={rotulo.toLowerCase()} aoClicar={sortearEste} />}
      </span>
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {opcoes.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nome}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <form
      className="bloco"
      onSubmit={(e) => {
        e.preventDefault()
        criar(pedido)
      }}
    >
      {tem2024 && (
        <div className="campo">
          <span className="rotulo">Edição</span>
          <div className="segmentos" role="group" aria-label="Edição">
            {(['2014', '2024'] as const).map((e) => (
              <button key={e} type="button" aria-pressed={edicao === e} onClick={() => trocarEdicao(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>
      )}
      {campo('Raça', pedido.racaId, o.racas, (v) => mudar({ racaId: v, subracaId: obterRaca(v).subracas[0]?.id ?? null }), sortearRaca)}
      {raca &&
        raca.subracas.length > 0 &&
        campo(
          raca.rotuloDaSubraca ?? 'Sub-raça',
          pedido.subracaId ?? '',
          raca.subracas,
          (v) => mudar({ subracaId: v }),
          () => mudar({ subracaId: sortear(raca.subracas).id }),
        )}
      {campo(
        'Classe',
        pedido.classeId,
        o.classes,
        (v) => mudar({ classeId: v, subclasseId: null }),
        () => mudar({ classeId: sortear(o.classes).id, subclasseId: null }),
      )}
      {campo(
        'Antecedente',
        pedido.antecedenteId,
        o.antecedentes,
        (v) => mudar({ antecedenteId: v }),
        () => mudar({ antecedenteId: sortear(o.antecedentes).id }),
      )}
      <label className="campo">
        <span className="rotulo">Nível (1 a 20)</span>
        <input type="number" inputMode="numeric" min={1} max={20} value={pedido.nivel} onChange={(e) => nivel(Number(e.target.value))} />
      </label>
      <label className="campo">
        <span className="rotulo">Nome (deixe vazio para sortear)</span>
        <input value={pedido.nome} onChange={(e) => mudar({ nome: e.target.value })} autoComplete="off" />
      </label>
      <label className="alternar">
        <input type="checkbox" checked={sobrenome} onChange={(e) => setSobrenome(e.target.checked)} />
        <span>Com sobrenome</span>
      </label>
      <div className="acoes">
        <button type="button" className="botao" onClick={() => criar(sortearPedido({ edicao, nivel: pedido.nivel }, Math.random))}>
          <Icone nome="d20" />
          Tudo aleatório
        </button>
        <button type="submit" className="botao botao--primario">
          Criar
        </button>
      </div>
    </form>
  )
}

function CriarRapido({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const [papel, setPapel] = useState<PapelDePersonagem>('npc')
  const [modo, setModo] = useState<'modelo' | 'motor'>('modelo')
  return (
    <Dialogo aberto={aberto} titulo="Criar rápido" aoFechar={aoFechar}>
      <div className="bloco">
        <div className="campo">
          <span className="rotulo">Papel</span>
          <div className="segmentos" role="group" aria-label="Papel">
            {PAPEIS.map((p) => (
              <button key={p.id} type="button" aria-pressed={papel === p.id} onClick={() => setPapel(p.id)}>
                {p.nome}
              </button>
            ))}
          </div>
        </div>
        <div className="campo">
          <span className="rotulo">Montar a partir de</span>
          <div className="segmentos" role="group" aria-label="Montar a partir de">
            <button type="button" aria-pressed={modo === 'modelo'} onClick={() => setModo('modelo')}>
              Modelo do SRD
            </button>
            <button type="button" aria-pressed={modo === 'motor'} onClick={() => setModo('motor')}>
              Raça, classe e nível
            </button>
          </div>
        </div>
      </div>
      {modo === 'modelo' ? <PorModelo papel={papel} /> : <PorMotor papel={papel} />}
    </Dialogo>
  )
}

export function MeusPersonagens() {
  const meus = useMeusMonstros()
  const entrada = useRef<HTMLInputElement>(null)
  const [mensagem, setMensagem] = useState('')
  const [rapido, setRapido] = useState(false)

  async function importar(arquivo: File | undefined) {
    if (!arquivo) return
    const r = importarMonstros(await arquivo.text())
    setMensagem(r.ok ? `${r.quantos} ${r.quantos === 1 ? 'personagem importado' : 'personagens importados'}.` : r.erro)
  }

  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina lista">
        <div className="lista__cabeca">
          <div>
            <h1>Meus personagens</h1>
            <p className="suave">NPCs, inimigos e aliados para a campanha. Ficam na sua conta e só você vê.</p>
          </div>
          <div className="acoes">
            <button type="button" className="botao botao--primario" onClick={() => setRapido(true)}>
              <Icone nome="d20" />
              Criar rápido
            </button>
            <button type="button" className="botao" onClick={() => irPara(caminho.monstro(meusMonstros.novo().id))}>
              <Icone nome="mais" />
              Em branco
            </button>
            <button type="button" className="botao" onClick={() => entrada.current?.click()}>
              <Icone nome="subir" />
              Importar
            </button>
            <button
              type="button"
              className="botao"
              disabled={!meus.length}
              onClick={() => baixarArquivo('meus-personagens.json', exportarMonstros(meus))}
            >
              <Icone nome="baixar" />
              Exportar
            </button>
            <a className="botao" href={caminho.bestiario()}>
              <Icone nome="livro" />
              Bestiário SRD
            </a>
          </div>
          <input
            ref={entrada}
            type="file"
            accept="application/json,.json"
            className="visualmente-oculto"
            tabIndex={-1}
            aria-hidden="true"
            aria-label="Arquivo de personagens"
            onChange={(e) => {
              void importar(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        <p className="lista__mensagem" role="status" aria-live="polite">
          {mensagem}
        </p>
        <SeletorDeMonstro soMeus />
      </main>
      <CriarRapido aberto={rapido} aoFechar={() => setRapido(false)} />
    </>
  )
}
