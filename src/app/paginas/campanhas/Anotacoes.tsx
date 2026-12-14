import { useEffect, useMemo, useState } from 'react'
import {
  alterarPasta,
  apagarAnotacao,
  apagarPasta,
  criarAnotacao,
  criarPasta,
  LIMITE_DO_TEXTO,
  listarAnotacoes,
  listarPastas,
  salvarAnotacao,
  type Anotacao,
  type PastaDeAnotacoes,
} from '../../../nuvem/anotacoes'
import { mesaDaCampanha, type MinhaCampanha } from '../../../nuvem/campanhas'
import { usuarioAtual } from '../../../nuvem/nuvem'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { useCarga } from './usarCarga'

type Pedido = { tipo: 'pasta'; pasta: PastaDeAnotacoes } | { tipo: 'nota'; nota: Anotacao } | null

/** Anotações da campanha em pastas. Cada pessoa da mesa tem as suas; a pasta é só dela ou compartilhada com a mesa. */
export function Anotacoes({ c }: { c: MinhaCampanha }) {
  const carga = useCarga(async () => ({ pastas: await listarPastas(c.id), notas: await listarAnotacoes(c.id) }), [c.id])
  const mesa = useCarga(() => mesaDaCampanha(c.id), [c.id])
  const [pastas, setPastas] = useState<PastaDeAnotacoes[]>([])
  const [notas, setNotas] = useState<Anotacao[]>([])
  const [pastaId, setPastaId] = useState<string | null>(null)
  const [notaId, setNotaId] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [apagando, setApagando] = useState<Pedido>(null)
  const eu = usuarioAtual()

  useEffect(() => {
    if (!carga.dados) return
    setPastas(carga.dados.pastas)
    setNotas(carga.dados.notas)
  }, [carga.dados])

  const pasta = pastas.find((p) => p.id === pastaId) ?? null
  const nota = notas.find((n) => n.id === notaId) ?? null
  const minha = (autor: string) => autor === eu
  const dosAutores = useMemo(() => {
    const m = new Map<string, string>()
    for (const x of mesa.dados ?? []) m.set(x.usuario, x.apelido || x.personagem_nome || 'Jogador')
    m.set(c.mestre, 'Mestre')
    return m
  }, [mesa.dados, c.mestre])
  const quem = (autor: string) => (minha(autor) ? 'você' : (dosAutores.get(autor) ?? 'Jogador'))

  const falhou = (e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')

  const novaPasta = () => {
    if (!nome.trim()) return
    setErro('')
    criarPasta(c.id, nome)
      .then((p) => {
        setPastas((l) => [...l, p])
        setPastaId(p.id)
        setNotaId(null)
        setNome('')
      })
      .catch(falhou)
  }
  const novaNota = (p: PastaDeAnotacoes) => {
    setErro('')
    criarAnotacao(c.id, p.id)
      .then((n) => {
        setNotas((l) => [...l, n])
        setNotaId(n.id)
      })
      .catch(falhou)
  }
  const confirmarApagar = () => {
    const alvo = apagando
    setApagando(null)
    if (!alvo) return
    if (alvo.tipo === 'pasta') {
      apagarPasta(alvo.pasta.id)
        .then(() => {
          setPastas((l) => l.filter((p) => p.id !== alvo.pasta.id))
          setNotas((l) => l.filter((n) => n.pasta_id !== alvo.pasta.id))
          if (pastaId === alvo.pasta.id) {
            setPastaId(null)
            setNotaId(null)
          }
        })
        .catch(falhou)
    } else {
      apagarAnotacao(alvo.nota.id)
        .then(() => {
          setNotas((l) => l.filter((n) => n.id !== alvo.nota.id))
          if (notaId === alvo.nota.id) setNotaId(null)
        })
        .catch(falhou)
    }
  }

  return (
    <div className="anotacoes">
      <section className="bloco" aria-labelledby="t-pastas">
        <h2 id="t-pastas">Pastas</h2>
        <p className="campo__ajuda">
          Cada pasta é só sua até você compartilhá-la: aí a mesa toda lê, e só você edita. Qualquer pessoa da campanha pode ter as suas.
        </p>
        {carga.erro && (
          <p className="aviso" role="alert">
            {carga.erro}
          </p>
        )}
        {carga.carregando && !carga.dados ? (
          <p className="suave">Carregando…</p>
        ) : pastas.length === 0 ? (
          <p className="suave">Nenhuma pasta ainda. Crie a primeira abaixo.</p>
        ) : (
          <ul className="anotacoes__pastas">
            {pastas.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="anotacoes__pasta"
                  aria-pressed={p.id === pastaId}
                  onClick={() => {
                    setPastaId(p.id)
                    setNotaId(null)
                  }}
                >
                  <span className="anotacoes__nome">{p.nome}</span>
                  <span className="etiqueta-campanha">{p.compartilhada ? `Compartilhada · ${quem(p.autor)}` : 'Só sua'}</span>
                  <span className="suave">{notas.filter((n) => n.pasta_id === p.id).length}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="anotacoes__nova"
          onSubmit={(e) => {
            e.preventDefault()
            novaPasta()
          }}
        >
          <label className="campo">
            <span className="rotulo">Nova pasta</span>
            <input value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
          </label>
          <button type="submit" className="botao botao--primario" disabled={!nome.trim()}>
            <Icone nome="mais" />
            Criar pasta
          </button>
        </form>
        {erro && (
          <p className="aviso" role="alert">
            {erro}
          </p>
        )}
      </section>

      {pasta && (
        <section className="bloco" aria-labelledby="t-pasta-aberta">
          <div className="anotacoes__cabeca">
            {minha(pasta.autor) ? (
              <NomeDaPasta
                pasta={pasta}
                aoMudar={(nomeNovo) => {
                  setPastas((l) => l.map((p) => (p.id === pasta.id ? { ...p, nome: nomeNovo } : p)))
                  alterarPasta(pasta.id, { nome: nomeNovo }).catch(falhou)
                }}
              />
            ) : (
              <h2 id="t-pasta-aberta">{pasta.nome}</h2>
            )}
            {minha(pasta.autor) ? (
              <div className="anotacoes__acoes">
                <label className="opcao">
                  <input
                    type="checkbox"
                    checked={pasta.compartilhada}
                    onChange={(e) => {
                      const compartilhada = e.target.checked
                      setPastas((l) => l.map((p) => (p.id === pasta.id ? { ...p, compartilhada } : p)))
                      alterarPasta(pasta.id, { compartilhada }).catch(falhou)
                    }}
                  />
                  <span>Compartilhar com a mesa</span>
                </label>
                <button type="button" className="botao botao--fantasma" onClick={() => setApagando({ tipo: 'pasta', pasta })}>
                  <Icone nome="lixo" />
                  Apagar pasta
                </button>
              </div>
            ) : (
              <p className="suave">Pasta de {quem(pasta.autor)}, só leitura.</p>
            )}
          </div>

          {notas.filter((n) => n.pasta_id === pasta.id).length === 0 ? (
            <p className="suave">Esta pasta está vazia.</p>
          ) : (
            <ul className="anotacoes__notas">
              {notas
                .filter((n) => n.pasta_id === pasta.id)
                .map((n) => (
                  <li key={n.id}>
                    <button type="button" className="anotacoes__pasta" aria-pressed={n.id === notaId} onClick={() => setNotaId(n.id)}>
                      <span className="anotacoes__nome">{n.titulo || 'Sem título'}</span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
          {minha(pasta.autor) && (
            <button type="button" className="botao" onClick={() => novaNota(pasta)}>
              <Icone nome="mais" />
              Nova anotação
            </button>
          )}
        </section>
      )}

      {pasta && nota && (
        <Editor
          key={nota.id}
          nota={nota}
          editavel={minha(nota.autor)}
          aoSalvar={(titulo, texto) =>
            salvarAnotacao(nota.id, titulo, texto).then(() => {
              setNotas((l) => l.map((n) => (n.id === nota.id ? { ...n, titulo, texto } : n)))
            })
          }
          aoApagar={() => setApagando({ tipo: 'nota', nota })}
          podeApagar={minha(nota.autor) || (c.souMestre && pasta.compartilhada)}
        />
      )}

      <Dialogo
        aberto={!!apagando}
        titulo={apagando?.tipo === 'pasta' ? 'Apagar pasta' : 'Apagar anotação'}
        aoFechar={() => setApagando(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setApagando(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao--perigo" onClick={confirmarApagar}>
              Apagar
            </button>
          </>
        }
      >
        <p>
          {apagando?.tipo === 'pasta'
            ? `A pasta "${apagando.pasta.nome}" e todas as anotações dentro dela somem para sempre.`
            : 'A anotação some para sempre.'}
        </p>
      </Dialogo>
    </div>
  )
}

function NomeDaPasta({ pasta, aoMudar }: { pasta: PastaDeAnotacoes; aoMudar: (nome: string) => void }) {
  const [nome, setNome] = useState(pasta.nome)
  useEffect(() => setNome(pasta.nome), [pasta.nome])
  return (
    <label className="campo anotacoes__titulo">
      <span className="rotulo">Nome da pasta</span>
      <input
        value={nome}
        maxLength={60}
        onChange={(e) => setNome(e.target.value)}
        onBlur={() => {
          const limpo = nome.trim()
          if (!limpo) setNome(pasta.nome)
          else if (limpo !== pasta.nome) aoMudar(limpo)
        }}
      />
    </label>
  )
}

function Editor({
  nota,
  editavel,
  podeApagar,
  aoSalvar,
  aoApagar,
}: {
  nota: Anotacao
  editavel: boolean
  podeApagar: boolean
  aoSalvar: (titulo: string, texto: string) => Promise<void>
  aoApagar: () => void
}) {
  const [titulo, setTitulo] = useState(nota.titulo)
  const [texto, setTexto] = useState(nota.texto)
  const [estado, setEstado] = useState('')
  const salvar = () => {
    if (titulo === nota.titulo && texto === nota.texto) return
    setEstado('Salvando…')
    aoSalvar(titulo, texto)
      .then(() => setEstado('Salvo.'))
      .catch((e: Error) => setEstado(e.message))
  }
  return (
    <section className="bloco" aria-labelledby="t-anotacao">
      <h2 id="t-anotacao">Anotação</h2>
      <label className="campo">
        <span className="rotulo">Título</span>
        <input value={titulo} maxLength={80} readOnly={!editavel} onChange={(e) => setTitulo(e.target.value)} onBlur={salvar} />
      </label>
      <label className="campo">
        <span className="rotulo">Texto</span>
        <textarea
          rows={12}
          value={texto}
          maxLength={LIMITE_DO_TEXTO}
          readOnly={!editavel}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={salvar}
        />
        <span className="campo__ajuda" aria-live="polite">
          {estado || (editavel ? 'Salva ao sair do campo.' : '')}
        </span>
      </label>
      {podeApagar && (
        <button type="button" className="botao botao--fantasma" onClick={aoApagar}>
          <Icone nome="lixo" />
          Apagar anotação
        </button>
      )}
    </section>
  )
}
