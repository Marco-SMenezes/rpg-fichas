/** O mapa no combate: fichas ao vivo para a mesa toda; o mestre também revela e esconde áreas. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { alcance, andavel, bordaPerto, metrosDoTexto, revelarArea, usarPorta, portaEm, type Casa, type Mapa } from '../../../mapas/mapa'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import type { Participante, Segredo } from '../../../nuvem/combate'
import {
  carregarMesa,
  listarMapas,
  moverFicha,
  ouvirMapa,
  porNaMesa,
  salvarMapa,
  tirarDaMesa,
  type MapaNaMesa,
  type MapaSalvo,
  type Posicoes,
} from '../../../nuvem/mapas'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import { usePersonagens } from '../../estado'
import { caminho } from '../../rotas'
import { DesenhoDoMapa, type Ficha, type Ponto } from './DesenhoDoMapa'
import '../../estilos/mapas.css'

type Modo = 'fichas' | 'revelar' | 'esconder'

export function MapaDoCombate({
  c,
  combateId,
  vez,
  participantes,
  segredos,
}: {
  c: MinhaCampanha
  combateId: string
  vez: string | null
  participantes: Participante[]
  segredos: Record<string, Segredo>
}) {
  const [naMesa, setNaMesa] = useState<MapaNaMesa | null>(null)
  const [posicoes, setPosicoes] = useState<Posicoes>({})
  const [mapas, setMapas] = useState<MapaSalvo[]>([])
  const [selecionada, setSelecionada] = useState<string | null>(null)
  const [modo, setModo] = useState<Modo>('fichas')
  const [arraste, setArraste] = useState<{ a: Casa; b: Casa } | null>(null)
  const [zoom, setZoom] = useState(30)
  const [erro, setErro] = useState('')
  const fichas = usePersonagens()
  const ultima = useRef(0)

  const recarregar = useCallback(async () => {
    const minha = ++ultima.current
    try {
      const [mesa, salvos] = await Promise.all([carregarMesa(combateId), c.souMestre ? listarMapas(c.id) : Promise.resolve([])])
      if (minha !== ultima.current) return
      setNaMesa(mesa.naMesa)
      setPosicoes(mesa.posicoes)
      setMapas(salvos)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar o mapa.')
    }
  }, [c.id, c.souMestre, combateId])

  useEffect(() => {
    void recarregar()
    let espera: ReturnType<typeof setTimeout>
    const parar = ouvirMapa(combateId, () => {
      clearTimeout(espera)
      espera = setTimeout(() => void recarregar(), 150)
    })
    return () => {
      clearTimeout(espera)
      parar()
    }
  }, [combateId, recarregar])

  const fazer = (f: () => Promise<unknown>) => {
    setErro('')
    f()
      .catch((e) => setErro(e instanceof Error ? e.message : 'Algo deu errado.'))
      .finally(() => void recarregar())
  }

  const salvo = naMesa && mapas.find((m) => m.id === naMesa.mapa_id)
  // O mestre vê o mapa inteiro; a mesa, só a vista que recebeu.
  const mapa: Mapa | null = naMesa ? (salvo ? salvo.dados : naMesa.vista) : null
  const revelado = naMesa?.vista.revelado ?? null

  const escolher = c.souMestre && (
    <label className="mapa__escolha">
      Mapa
      <select
        value={naMesa?.mapa_id ?? ''}
        onChange={(e) => {
          const m = mapas.find((x) => x.id === e.target.value)
          setSelecionada(null)
          setModo('fichas')
          fazer(async () => {
            await tirarDaMesa(combateId)
            if (m) await porNaMesa(combateId, m.id, m.dados, null)
          })
        }}
      >
        <option value="">Sem mapa</option>
        {mapas.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nome}
          </option>
        ))}
      </select>
    </label>
  )

  if (!mapa || !naMesa) {
    if (!c.souMestre) return null
    return mapas.length ? (
      <div className="mapas">{escolher}</div>
    ) : (
      <p>
        <a href={caminho.campanha(c.id, 'mapas')}>Criar um mapa</a>
      </p>
    )
  }

  const minha = (p: Participante) => c.souMestre || (p.tipo === 'jogador' && !!p.personagem_id && fichas.some((f) => f.id === p.personagem_id))
  const noMapa = participantes.filter((p) => {
    const casa = posicoes[p.id]
    return casa && casa.x < mapa.largura && casa.y < mapa.altura
  })
  const fora = participantes.filter((p) => !noMapa.includes(p) && minha(p))
  const escolhida = participantes.find((p) => p.id === selecionada)

  const metros = (p: Participante): number | null => {
    const monstro = segredos[p.id]?.monstro
    if (monstro) return metrosDoTexto(monstro.deslocamento)
    const ficha = fichas.find((f) => f.id === p.personagem_id)
    return ficha ? calcularFicha(ficha).deslocamento : null
  }
  const origem = escolhida && posicoes[escolhida.id]
  const passos = escolhida && origem ? metros(escolhida) : null
  const destaque = origem && passos ? alcance(mapa, origem, passos) : []

  const mover = (id: string, casa: Casa) => {
    if (!andavel(mapa, casa)) return
    setPosicoes((p) => ({ ...p, [id]: casa }))
    fazer(() => moverFicha(id, combateId, casa))
  }
  const tocar = (p: Ponto) => {
    if (modo !== 'fichas') setArraste({ a: p, b: p })
    else if (selecionada) {
      mover(selecionada, { x: p.x, y: p.y })
      setSelecionada(null)
    } else if (salvo) abrirPorta(p)
  }
  // Sem ficha escolhida, o mestre toca numa porta para abrir ou fechar.
  const abrirPorta = (p: Ponto) => {
    const { chave, distancia } = bordaPerto(p)
    if (!salvo || salvo.dados.bordas[chave] !== 'porta' || distancia > 0.35) return
    const dados = usarPorta(salvo.dados, chave, portaEm(salvo.dados, chave).tipo)
    setMapas((l) => l.map((m) => (m.id === salvo.id ? { ...m, dados } : m)))
    fazer(async () => {
      await salvarMapa(salvo.id, salvo.nome, dados)
      await porNaMesa(combateId, salvo.id, dados, revelado)
    })
  }
  const soltar = () => {
    if (!arraste || !salvo || revelado === null) return
    const novo = revelarArea(revelado, salvo.dados, arraste.a, arraste.b, modo === 'revelar')
    setArraste(null)
    setNaMesa({ ...naMesa, vista: { ...naMesa.vista, revelado: novo } })
    fazer(() => porNaMesa(combateId, salvo.id, salvo.dados, novo))
  }

  const desenho: Ficha[] = noMapa.map((p) => ({
    id: p.id,
    nome: p.nome,
    foto: p.foto,
    casa: posicoes[p.id]!,
    lado: p.tipo === 'monstro' ? 'inimigo' : 'jogador',
    selecionada: selecionada === p.id,
    naVez: vez === p.id,
    morta: p.morto,
  }))

  return (
    <div className="mapas" role="region" aria-label="Mapa do combate">
      {escolher}
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {c.souMestre && (
        <div className="mapa__ferramentas">
          <label className="mapa__marca">
            <input
              type="checkbox"
              checked={revelado !== null}
              disabled={!salvo}
              onChange={(e) => {
                if (!salvo) return
                setModo('fichas')
                const novo = e.target.checked ? '0'.repeat(mapa.largura * mapa.altura) : null
                setNaMesa({ ...naMesa, vista: { ...naMesa.vista, revelado: novo } })
                fazer(() => porNaMesa(combateId, salvo.id, salvo.dados, novo))
              }}
            />
            Esconder áreas
          </label>
          {revelado !== null &&
            (['fichas', 'revelar', 'esconder'] as Modo[]).map((m) => (
              <button
                key={m}
                type="button"
                className="botao"
                aria-pressed={modo === m}
                onClick={() => {
                  setModo(m)
                  setSelecionada(null)
                }}
              >
                {m === 'fichas' ? 'Fichas' : m === 'revelar' ? 'Revelar' : 'Esconder'}
              </button>
            ))}
        </div>
      )}
      <DesenhoDoMapa
        mapa={mapa}
        zoom={zoom}
        rotulo={salvo ? `Mapa ${salvo.nome}` : 'Mapa'}
        desenhando={modo !== 'fichas'}
        destaque={destaque}
        previa={arraste}
        fichas={desenho}
        escondidas={c.souMestre ? revelado : null}
        aoApontar={tocar}
        aoArrastar={(p) => setArraste((a) => a && { a: a.a, b: p })}
        aoSoltar={soltar}
        aoEscolherFicha={(id) => {
          const p = participantes.find((x) => x.id === id)
          if (p && minha(p)) setSelecionada((s) => (s === id ? null : id))
        }}
        aoTeclarNaFicha={(id, dx, dy) => {
          const p = participantes.find((x) => x.id === id)
          if (p && minha(p)) mover(id, { x: posicoes[id]!.x + dx, y: posicoes[id]!.y + dy })
        }}
      />
      <div className="mapa__barra">
        {fora.map((p) => (
          <button
            key={p.id}
            type="button"
            className="botao mapa__fora"
            aria-pressed={selecionada === p.id}
            onClick={() => setSelecionada((s) => (s === p.id ? null : p.id))}
          >
            <Marca p={p} />
            {p.nome}
          </button>
        ))}
        <button type="button" className="botao" aria-label="Diminuir o zoom" disabled={zoom <= 15} onClick={() => setZoom((z) => z - 5)}>
          −
        </button>
        <button type="button" className="botao" aria-label="Aumentar o zoom" disabled={zoom >= 60} onClick={() => setZoom((z) => z + 5)}>
          +
        </button>
      </div>
    </div>
  )
}

function Marca({ p }: { p: Participante }) {
  if (p.foto) return <img className="mapa__marcador mapa__marcador--foto" src={p.foto} alt="" />
  return <span className={`mapa__marcador mapa__marcador--${p.tipo === 'monstro' ? 'inimigo' : 'jogador'}`} aria-hidden="true" />
}
