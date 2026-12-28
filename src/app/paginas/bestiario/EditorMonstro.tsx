import { useEffect, useState, type ReactNode } from 'react'
import { useAbaLembrada } from '../../useAbaLembrada'
import { meusMonstros, useMeusMonstros } from '../../../bestiario/meus'
import { ATRIBUTOS } from '../../../regras/dnd5e/dados/atributos'
import { TIPOS_DE_MONSTRO, xpDoNd } from '../../../regras/dnd5e/dados/monstros/busca'
import type { Monstro, TextoDeMonstro } from '../../../regras/dnd5e/dados/monstros/tipos'
import { BlocoMonstro } from '../../componentes/BlocoMonstro'
import { BarraDaAba } from '../../componentes/BarraDaAba'
import { PAPEIS, papelDe, type PapelDePersonagem } from '../../../bestiario/papeis'
import { CampoRetrato } from '../../componentes/CampoRetrato'
import { Confirmar } from '../../componentes/Confirmar'
import { pedidoDaTroca, refazerFicha } from '../../../bestiario/fichaDoMestre'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { Topo } from '../../componentes/Topo'
import { CLASSES, OUTROS_SUBTIPOS, RACAS, TENDENCIAS } from '../../../bestiario/opcoes'
import { CLASSES as CLASSES_DO_SITE, RACAS as RACAS_DO_SITE } from '../../../regras/dnd5e/dados'
import {
  comTextoDoTraco,
  comTracoSorteado,
  ORIGENS_DE_NOME,
  rolarAtributo,
  rolarAtributos,
  rolarVida,
  sortearCondicoes,
  sortearDanos,
  sortearIdiomasLivres,
  sortearNome,
  TIPOS_DE_TRACO,
} from '../../../bestiario/gerador'
import { caminho, irPara } from '../../rotas'

const TAMANHOS = ['Miúdo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Imenso']
const NDS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))]

type AbaDoEditor = 'geral' | 'combate' | 'detalhes' | 'textos' | 'resumo'
const ABAS: { id: AbaDoEditor; nome: string }[] = [
  { id: 'geral', nome: 'Geral' },
  { id: 'combate', nome: 'Combate' },
  { id: 'detalhes', nome: 'Detalhes' },
  { id: 'textos', nome: 'Traços e ações' },
  { id: 'resumo', nome: 'Resumo' },
]

const LISTAS: [keyof Pick<Monstro, 'tracos' | 'acoes' | 'acoesBonus' | 'reacoes' | 'lendarias'>, string][] = [
  ['tracos', 'Traços'],
  ['acoes', 'Ações'],
  ['acoesBonus', 'Ações bônus'],
  ['reacoes', 'Reações'],
  ['lendarias', 'Ações lendárias'],
]

/** Nomes sem repetir (ignora maiúsculas), na ordem em que aparecem. */
function semRepetir(nomes: string[]): string[] {
  const vistos = new Set<string>()
  return nomes.filter((n) => {
    const k = n.toLowerCase()
    if (vistos.has(k)) return false
    vistos.add(k)
    return true
  })
}

/** Raças da lista fixa mais todas as espécies carregadas no site (2014 e 2024), sem as sub-raças. */
function racasDoSite(): string[] {
  return semRepetir([...RACAS, ...RACAS_DO_SITE.map((r) => r.nome.toLowerCase())])
}

/** Separa "elfo (alto elfo)" em raça e sub-raça; entende também um valor antigo que traz só a sub-raça ("alto elfo"). */
function dividirSubtipo(v: string): { raca: string; sub: string } {
  if (racasDoSite().includes(v)) return { raca: v, sub: '' }
  for (const r of RACAS_DO_SITE) {
    for (const s of r.subracas) if (s.nome.toLowerCase() === v.toLowerCase()) return { raca: r.nome.toLowerCase(), sub: v }
  }
  const m = v.match(/^(.*?)\s*\((.+)\)$/)
  return m ? { raca: m[1]!, sub: m[2]! } : { raca: v, sub: '' }
}

const NIVEIS = Array.from({ length: 20 }, (_, i) => String(i + 1))

/** Subclasses que o site conhece para a classe. */
function subclassesDe(classe: string): string[] {
  return semRepetir(CLASSES_DO_SITE.filter((c) => c.nome === classe).flatMap((c) => c.subclasses.map((x) => x.nome)))
}

/** Do resto da classe ("3 (O Gênio)") tira o nível e a subclasse. */
function nivelDaClasse(classe: string): { nivel: string; sub: string } {
  const resto = dividirClasse(classe).resto
  const m = resto.match(/^(\d+)?\s*(?:\((.*)\))?$/)
  return m ? { nivel: m[1] ?? '', sub: m[2] ?? '' } : { nivel: '', sub: resto }
}

/** Monta de novo "Bruxo 3 (O Gênio)" trocando só o nível ou só a subclasse. */
function montarClasse(classe: string, troca: { nivel?: string; sub?: string }): string {
  const { base } = dividirClasse(classe)
  const atual = nivelDaClasse(classe)
  const nivel = troca.nivel ?? atual.nivel
  const sub = troca.sub ?? atual.sub
  return [base, nivel, sub ? `(${sub})` : ''].filter(Boolean).join(' ')
}

/** Separa "Bruxo 3 (O Gênio)" em a classe ("Bruxo") e o resto ("3 (O Gênio)"). */
function dividirClasse(v: string): { base: string; resto: string } {
  const base = classesDoSite()
    .filter((c) => v === c || v.startsWith(`${c} `))
    .sort((x, y) => y.length - x.length)[0]
  return base ? { base, resto: v.slice(base.length).replace(/^\s+/, '') } : { base: v, resto: '' }
}

/** Sub-raças que o site conhece para a raça escolhida. */
function subracasDe(raca: string): string[] {
  const r = RACAS_DO_SITE.filter((x) => x.nome.toLowerCase() === raca.toLowerCase())
  return semRepetir(r.flatMap((x) => x.subracas.map((s) => s.nome.toLowerCase())))
}

const ESPACO_DO_TAMANHO: Record<string, string> = {
  Miúdo: 'Ocupa até 75 cm de lado (menor que um quadrado)',
  Pequeno: 'Ocupa 1,5 m de lado (1 quadrado)',
  Médio: 'Ocupa 1,5 m de lado (1 quadrado)',
  Grande: 'Ocupa 3 m de lado (2 × 2 quadrados)',
  Enorme: 'Ocupa 4,5 m de lado (3 × 3 quadrados)',
  Imenso: 'Ocupa 6 m de lado ou mais (4 × 4 quadrados ou mais)',
}

/** Classes da lista fixa mais todas as carregadas no site. */
function classesDoSite(): string[] {
  return semRepetir([...CLASSES, ...CLASSES_DO_SITE.map((c) => c.nome)])
}

export function EditorMonstro({ id }: { id: string }) {
  const meus = useMeusMonstros()
  const m = meus.find((x) => x.id === id)

  useEffect(() => {
    document.title = m ? `${m.nome} · Tomo` : 'Tomo'
    return () => {
      document.title = 'Tomo'
    }
  }, [m])

  if (!m)
    return (
      <>
        <Topo voltarPara={caminho.meusPersonagens()} titulo="Personagem" />
        <main id="conteudo" tabIndex={-1} className="pagina vazio">
          <h1>Personagem não encontrado</h1>
          <p className="suave">Ele pode ter sido excluído.</p>
          <a className="botao" href={caminho.meusPersonagens()}>
            Ver o elenco
          </a>
        </main>
      </>
    )
  return <Editor key={m.id} m={m} />
}

function Editor({ m }: { m: Monstro }) {
  const [excluindo, setExcluindo] = useState(false)
  const [refazendo, setRefazendo] = useState(false)
  const [aba, setAba] = useAbaLembrada('monstro:' + m.id, 'geral') as [AbaDoEditor, (a: AbaDoEditor) => void]
  const mudar = (parte: Partial<Monstro>) => {
    const novo = { ...m, ...parte }
    // O que veio impresso no livro deixa de valer quando o mestre muda aquilo de que ele falava.
    if (parte.atributos) delete novo.iniciativa
    if (parte.nd !== undefined) delete novo.xpNoCovil
    if (['tipo', 'subtipo', 'tamanho', 'tendencia'].some((k) => k in parte)) delete novo.linhaDoTipo
    return meusMonstros.salvar(novo)
  }
  const troca = pedidoDaTroca(m)
  const texto = (k: keyof Monstro, rotulo: string, dica = '') => (
    <label className="campo">
      <span className="rotulo">{rotulo}</span>
      <input value={String(m[k] ?? '')} placeholder={dica} onChange={(e) => mudar({ [k]: e.target.value } as Partial<Monstro>)} />
    </label>
  )
  const numero = (k: 'ca' | 'pv', rotulo: string) => (
    <label className="campo">
      <span className="rotulo">{rotulo}</span>
      <CampoNumero valor={m[k]} min={0} aoMudar={(v) => mudar({ [k]: v ?? 0 })} />
    </label>
  )

  return (
    <>
      <Topo
        voltarPara={caminho.meusPersonagens()}
        titulo={m.nome}
        acoes={
          <button
            type="button"
            className="botao botao--fantasma botao--icone"
            onClick={() => setExcluindo(true)}
            aria-label="Excluir personagem"
            title="Excluir"
          >
            <Icone nome="lixo" />
          </button>
        }
      />
      <main id="conteudo" tabIndex={-1} className="pagina editor-monstro">
        <nav className="abas-ficha" aria-label="Seção do personagem">
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              className="abas-ficha__aba"
              aria-current={aba === a.id ? 'page' : undefined}
              onClick={() => setAba(a.id)}
            >
              {a.nome}
            </button>
          ))}
          <BarraDaAba ativa={aba} />
        </nav>
        <div className="editor-monstro__form">
          <div className="editor-monstro__aba" hidden={aba !== 'geral'}>
            <section className="bloco">
              <h2>Identidade</h2>
              {m.origem === 'meu' && <CampoDePapel papel={papelDe(m)} aoMudar={(papel) => mudar({ papel })} />}
              <CampoRetrato
                rotulo="Foto do personagem"
                ajuda="Opcional. Sem foto, aparece o ícone do tipo."
                valor={m.foto}
                nome={m.nome}
                aoMudar={(foto) => (foto ? mudar({ foto }) : mudar({ foto: undefined }))}
              />
              {texto('nome', 'Nome')}
              {m.origem === 'meu' && (
                <div className="acoes">
                  <button
                    type="button"
                    className="botao"
                    onClick={() =>
                      mudar({ nome: sortearNome(ORIGENS_DE_NOME[Math.floor(Math.random() * ORIGENS_DE_NOME.length)]!.id, Math.random, false) })
                    }
                  >
                    <Icone nome="d20" />
                    Sortear nome
                  </button>
                  <button
                    type="button"
                    className="botao"
                    onClick={() => mudar({ nome: sortearNome(ORIGENS_DE_NOME[Math.floor(Math.random() * ORIGENS_DE_NOME.length)]!.id, Math.random) })}
                  >
                    <Icone nome="d20" />
                    Sortear nome e sobrenome
                  </button>
                  {m.geradoPor && (
                    <button type="button" className="botao" onClick={() => setRefazendo(true)}>
                      <Icone nome="d20" />
                      Refazer pelo motor
                    </button>
                  )}
                </div>
              )}
              <div className="editor-monstro__grade">
                <Lista rotulo="Tipo" valor={m.tipo} opcoes={TIPOS_DE_MONSTRO} semVazio sortear aoMudar={(v) => mudar({ tipo: v })} />
                <Lista
                  rotulo="Raça"
                  valor={dividirSubtipo(m.subtipo).raca}
                  opcoes={papelDe(m) === 'inimigo' ? [...racasDoSite(), ...OUTROS_SUBTIPOS] : racasDoSite()}
                  sortear
                  aoMudar={(v) => mudar({ subtipo: v })}
                />
                {subracasDe(dividirSubtipo(m.subtipo).raca).length > 0 && (
                  <Lista
                    rotulo="Sub-raça"
                    valor={dividirSubtipo(m.subtipo).sub}
                    opcoes={subracasDe(dividirSubtipo(m.subtipo).raca)}
                    vazio="Nenhuma"
                    sortear
                    aoMudar={(v) => {
                      const { raca } = dividirSubtipo(m.subtipo)
                      mudar({ subtipo: v ? `${raca} (${v})` : raca })
                    }}
                  />
                )}
                {m.origem === 'meu' && (
                  <>
                    <Lista
                      rotulo="Classe"
                      valor={dividirClasse(m.classe ?? '').base}
                      opcoes={classesDoSite()}
                      vazio="Sem classe"
                      sortear
                      aoMudar={(v) => mudar({ classe: v ? [v, nivelDaClasse(m.classe ?? '').nivel].filter(Boolean).join(' ') : undefined })}
                    />
                    {m.classe && (
                      <>
                        <Lista
                          rotulo="Nível"
                          valor={nivelDaClasse(m.classe).nivel}
                          opcoes={NIVEIS}
                          sortear
                          aoMudar={(v) => mudar({ classe: montarClasse(m.classe ?? '', { nivel: v }) })}
                        />
                        {subclassesDe(dividirClasse(m.classe).base).length > 0 && (
                          <Lista
                            rotulo="Subclasse"
                            valor={nivelDaClasse(m.classe).sub}
                            opcoes={subclassesDe(dividirClasse(m.classe).base)}
                            vazio="Nenhuma"
                            sortear
                            aoMudar={(v) => mudar({ classe: montarClasse(m.classe ?? '', { sub: v }) })}
                          />
                        )}
                      </>
                    )}
                  </>
                )}
                <Lista rotulo="Tendência" valor={m.tendencia} opcoes={TENDENCIAS} sortear aoMudar={(v) => mudar({ tendencia: v })} />
                <Lista
                  rotulo="Tamanho"
                  valor={m.tamanho}
                  opcoes={TAMANHOS}
                  ajuda={ESPACO_DO_TAMANHO[m.tamanho]}
                  semVazio
                  sortear
                  aoMudar={(v) => mudar({ tamanho: v })}
                />
              </div>
              {troca && (
                <div className="nota" role="status">
                  <p>
                    A raça ou a classe mudou, mas o resto da ficha ainda é da anterior. Atualizar recalcula atributos, CA, vida, perícias, idiomas,
                    traços, ataques e magias, inclusive o que você ajustou à mão neles.
                  </p>
                  <div className="acoes">
                    <button type="button" className="botao botao--primario" onClick={() => meusMonstros.salvar(refazerFicha(m, pedidoDaTroca(m)!))}>
                      Atualizar ficha
                    </button>
                  </div>
                </div>
              )}
            </section>
            {m.origem === 'meu' && (
              <section className="bloco">
                <h2>História</h2>
                {TIPOS_DE_TRACO.map((t) => (
                  <div key={t} className="campo">
                    <span className="rotulo editor-monstro__rotulo-atributo">
                      {t}
                      <button
                        type="button"
                        className="botao botao--fantasma botao--icone"
                        aria-label={`Sortear ${t.toLowerCase()}`}
                        title={`Sortear ${t.toLowerCase()}`}
                        onClick={() => mudar({ tracos: comTracoSorteado(m.tracos, t, Math.random) })}
                      >
                        <Icone nome="d20" tamanho={16} />
                      </button>
                    </span>
                    <textarea
                      className="editor-monstro__area editor-monstro__area--curta editor-monstro__area--historia"
                      rows={3}
                      aria-label={t}
                      value={m.tracos.find((x) => x.nome === t)?.texto ?? ''}
                      onChange={(e) => mudar({ tracos: comTextoDoTraco(m.tracos, t, e.target.value) })}
                    />
                  </div>
                ))}
              </section>
            )}
          </div>

          <div className="editor-monstro__aba" hidden={aba !== 'combate'}>
            <section className="bloco">
              <h2>Defesa e movimento</h2>
              <div className="editor-monstro__grade">
                {numero('ca', 'Classe de Armadura')}
                {texto('caDescricao', 'Origem da CA', 'armadura natural…')}
                {numero('pv', 'Pontos de vida (média)')}
                {texto('dadosDeVida', 'Dados de vida', '2d6')}
              </div>
              <div className="acoes">
                <button
                  type="button"
                  className="botao"
                  disabled={rolarVida(m.dadosDeVida, () => 0) === null}
                  onClick={() => mudar({ pv: rolarVida(m.dadosDeVida, Math.random) ?? m.pv })}
                >
                  <Icone nome="d20" />
                  Rolar vida
                </button>
              </div>
              {texto('deslocamento', 'Deslocamento', '9 m, voo 18 m')}
            </section>

            <section className="bloco">
              <h2>Atributos</h2>
              <div className="acoes">
                <button type="button" className="botao" onClick={() => mudar({ atributos: rolarAtributos(Math.random) })}>
                  <Icone nome="d20" />
                  Rolar atributos (4d6, tira o menor)
                </button>
              </div>
              <div className="editor-monstro__atributos">
                {ATRIBUTOS.map((a) => (
                  <div key={a.id} className="campo">
                    <span className="rotulo editor-monstro__rotulo-atributo">
                      {a.abrev}
                      <button
                        type="button"
                        className="botao botao--fantasma botao--icone"
                        aria-label={`Rolar ${a.nome}`}
                        onClick={(e) => {
                          e.preventDefault()
                          mudar({ atributos: { ...m.atributos, [a.id]: rolarAtributo(Math.random) } })
                        }}
                      >
                        <Icone nome="d20" tamanho={16} />
                      </button>
                    </span>
                    <CampoNumero
                      rotulo={a.nome}
                      valor={m.atributos[a.id]}
                      min={1}
                      max={30}
                      aoMudar={(v) => mudar({ atributos: { ...m.atributos, [a.id]: v ?? 10 } })}
                    />
                  </div>
                ))}
              </div>
              <p className="rotulo">Testes de resistência (deixe em branco se não tiver)</p>
              <div className="editor-monstro__atributos">
                {ATRIBUTOS.map((a) => (
                  <label key={a.id} className="campo">
                    <span className="rotulo">{a.abrev}</span>
                    <CampoNumero
                      valor={m.salvaguardas[a.id]}
                      vazio
                      aoMudar={(v) => {
                        const s = { ...m.salvaguardas }
                        if (v === undefined) delete s[a.id]
                        else s[a.id] = v
                        mudar({ salvaguardas: s })
                      }}
                    />
                  </label>
                ))}
              </div>
            </section>
          </div>

          <div className="editor-monstro__aba" hidden={aba !== 'detalhes'}>
            <section className="bloco">
              <h2>Detalhes</h2>
              <ListaPericias m={m} mudar={mudar} />
              <CampoComSorteio
                rotulo="Vulnerabilidades"
                valor={m.vulnerabilidades}
                aoMudar={(v) => mudar({ vulnerabilidades: v })}
                sortear={() => sortearDanos(Math.random, 1)}
              />
              <CampoComSorteio
                rotulo="Resistências"
                valor={m.resistencias}
                aoMudar={(v) => mudar({ resistencias: v })}
                sortear={() => sortearDanos(Math.random, 2)}
              />
              <CampoComSorteio
                rotulo="Imunidades a dano"
                valor={m.imunidades}
                aoMudar={(v) => mudar({ imunidades: v })}
                sortear={() => sortearDanos(Math.random, 1)}
              />
              <CampoComSorteio
                rotulo="Imunidades a condições"
                valor={m.imunidadesACondicao}
                aoMudar={(v) => mudar({ imunidadesACondicao: v })}
                sortear={() => sortearCondicoes(Math.random)}
              />
              {texto('sentidos', 'Sentidos', 'visão no escuro 18 m, Percepção passiva 10')}
              <CampoComSorteio
                rotulo="Idiomas"
                valor={m.idiomas}
                aoMudar={(v) => mudar({ idiomas: v })}
                sortear={() => sortearIdiomasLivres(Math.random)}
              />
              <label className="campo">
                <span className="rotulo">Nível de desafio</span>
                <select value={m.nd} onChange={(e) => mudar({ nd: e.target.value, xp: xpDoNd(e.target.value) })}>
                  {NDS.map((n) => (
                    <option key={n} value={n}>
                      {n} ({xpDoNd(n).toLocaleString('pt-BR')} XP)
                    </option>
                  ))}
                </select>
              </label>
            </section>
          </div>

          <div className="editor-monstro__aba" hidden={aba !== 'textos'}>
            {LISTAS.map(([k, titulo]) => (
              <ListaDeTextos
                key={k}
                titulo={titulo}
                ocultos={k === 'tracos' ? [...TIPOS_DE_TRACO] : []}
                itens={m[k]}
                aoMudar={(itens) => mudar({ [k]: itens } as Partial<Monstro>)}
              >
                {k === 'lendarias' && m.lendarias.length > 0 && (
                  <label className="campo">
                    <span className="rotulo">Texto antes das ações lendárias</span>
                    <textarea
                      className="editor-monstro__area"
                      rows={linhasDe(m.descricaoLendaria)}
                      value={m.descricaoLendaria}
                      onChange={(e) => mudar({ descricaoLendaria: e.target.value })}
                    />
                  </label>
                )}
              </ListaDeTextos>
            ))}
          </div>

          <div className="editor-monstro__aba editor-monstro__aba--resumo" hidden={aba !== 'resumo'}>
            <div className="editor-monstro__resumo">
              <h2>{m.nome}</h2>
              <BlocoMonstro m={m} />
            </div>
          </div>
        </div>
      </main>

      <Confirmar
        aberto={refazendo}
        titulo="Refazer pelo motor? Atributos, CA, vida, perícias, traços e magias serão substituídos."
        acao="Refazer"
        aoConfirmar={() => {
          meusMonstros.salvar(refazerFicha(m, pedidoDaTroca(m) ?? { ...m.geradoPor!, nome: m.nome }))
          setRefazendo(false)
        }}
        aoFechar={() => setRefazendo(false)}
      />

      <Dialogo
        aberto={excluindo}
        titulo="Excluir personagem"
        aoFechar={() => setExcluindo(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setExcluindo(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                meusMonstros.excluir(m.id)
                irPara(caminho.meusPersonagens(), true)
              }}
            >
              <Icone nome="lixo" />
              Excluir
            </button>
          </>
        }
      >
        <p>
          <strong>{m.nome}</strong> será apagado da sua conta e deste aparelho.
        </p>
      </Dialogo>
    </>
  )
}

/** O papel é a primeira escolha ao criar: o que a mesa vê dele no combate. */
function CampoDePapel({ papel, aoMudar }: { papel: PapelDePersonagem; aoMudar: (p: PapelDePersonagem) => void }) {
  return (
    <div className="campo">
      <span className="rotulo">Papel</span>
      <div className="segmentos" role="group" aria-label="Papel">
        {PAPEIS.map((p) => (
          <button key={p.id} type="button" aria-pressed={papel === p.id} onClick={() => aoMudar(p.id)}>
            {p.nome}
          </button>
        ))}
      </div>
      <span className="campo__ajuda">{PAPEIS.find((p) => p.id === papel)?.ajuda}</span>
    </div>
  )
}

/** Lista de escolha; um valor antigo que não está na lista continua aparecendo e escolhível. */
function CampoComSorteio({
  rotulo,
  valor,
  aoMudar,
  sortear,
}: {
  rotulo: string
  valor: string
  aoMudar: (v: string) => void
  sortear: () => string
}) {
  return (
    <div className="campo">
      <span className="rotulo editor-monstro__rotulo-atributo">
        {rotulo}
        <button
          type="button"
          className="botao botao--fantasma botao--icone"
          aria-label={`Sortear ${rotulo.toLowerCase()}`}
          title={`Sortear ${rotulo.toLowerCase()}`}
          onClick={() => aoMudar(sortear())}
        >
          <Icone nome="d20" tamanho={16} />
        </button>
      </span>
      <input aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.target.value)} />
    </div>
  )
}

function Lista({
  rotulo,
  valor,
  opcoes,
  aoMudar,
  vazio = '—',
  semVazio = false,
  sortear = false,
  ajuda,
}: {
  rotulo: string
  valor: string
  opcoes: readonly string[]
  aoMudar: (v: string) => void
  vazio?: string
  semVazio?: boolean
  sortear?: boolean
  ajuda?: string
}) {
  return (
    <div className="campo">
      <span className="rotulo editor-monstro__rotulo-atributo">
        {rotulo}
        {sortear && (
          <button
            type="button"
            className="botao botao--fantasma botao--icone"
            aria-label={`Sortear ${rotulo.toLowerCase()}`}
            title={`Sortear ${rotulo.toLowerCase()}`}
            onClick={() => opcoes.length && aoMudar(opcoes[Math.floor(Math.random() * opcoes.length)]!)}
          >
            <Icone nome="d20" tamanho={16} />
          </button>
        )}
      </span>
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {!semVazio && <option value="">{vazio}</option>}
        {valor && !opcoes.includes(valor) && <option value={valor}>{valor || '—'}</option>}
        {opcoes.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      {ajuda && <span className="campo__ajuda">{ajuda}</span>}
    </div>
  )
}

function ListaPericias({ m, mudar }: { m: Monstro; mudar: (p: Partial<Monstro>) => void }) {
  const trocar = (i: number, p: Partial<Monstro['pericias'][number]>) => mudar({ pericias: m.pericias.map((x, j) => (j === i ? { ...x, ...p } : x)) })
  return (
    <fieldset className="editor-monstro__lista">
      <legend className="rotulo">Perícias</legend>
      {m.pericias.map((p, i) => (
        <div key={i} className="editor-monstro__pericia">
          <input value={p.nome} onChange={(e) => trocar(i, { nome: e.target.value })} aria-label={`Perícia ${i + 1}`} placeholder="Percepção" />
          <CampoNumero valor={p.bonus} aoMudar={(v) => trocar(i, { bonus: v ?? 0 })} rotulo={`Bônus de ${p.nome || 'perícia'}`} />
          <button
            type="button"
            className="botao botao--fantasma botao--icone"
            onClick={() => mudar({ pericias: m.pericias.filter((_, j) => j !== i) })}
            aria-label={`Remover ${p.nome || 'perícia'}`}
          >
            <Icone nome="lixo" />
          </button>
        </div>
      ))}
      <div>
        <button type="button" className="botao" onClick={() => mudar({ pericias: [...m.pericias, { nome: '', bonus: 0 }] })}>
          <Icone nome="mais" />
          Perícia
        </button>
      </div>
    </fieldset>
  )
}

/** Altura do campo de texto: cresce com o conteúdo (o mínimo é de 6 linhas, para textos longos como a Conjuração). */
const linhasDe = (texto: string) => Math.min(40, Math.max(6, texto.split('\n').reduce((n, l) => n + Math.ceil(l.length / 70) || n + 1, 0) + 1))

function ListaDeTextos({
  titulo,
  itens,
  aoMudar,
  ocultos = [],
  children,
}: {
  titulo: string
  itens: TextoDeMonstro[]
  aoMudar: (l: TextoDeMonstro[]) => void
  /** Itens que aparecem em outro lugar do editor (por nome) e não entram nesta lista. */
  ocultos?: string[]
  children?: ReactNode
}) {
  const [abertos, setAbertos] = useState<Set<number>>(new Set())
  const trocar = (i: number, p: Partial<TextoDeMonstro>) => aoMudar(itens.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const marcar = (i: number, aberto: boolean) =>
    setAbertos((a) => {
      const n = new Set(a)
      if (aberto) n.add(i)
      else n.delete(i)
      return n
    })
  const visiveis = itens.map((t, i) => ({ t, i })).filter(({ t }) => !ocultos.includes(t.nome))
  return (
    <section className="bloco">
      <h2>
        {titulo} <span className="suave">({visiveis.length})</span>
      </h2>
      {children}
      {visiveis.map(({ t, i }) => (
        <details key={i} className="editor-monstro__texto" open={abertos.has(i)} onToggle={(e) => marcar(i, e.currentTarget.open)}>
          <summary>{t.nome || 'Sem nome'}</summary>
          <div className="editor-monstro__pericia">
            <input value={t.nome} onChange={(e) => trocar(i, { nome: e.target.value })} aria-label={`${titulo}: nome ${i + 1}`} placeholder="Nome" />
            <button
              type="button"
              className="botao botao--fantasma botao--icone"
              onClick={() => aoMudar(itens.filter((_, j) => j !== i))}
              aria-label={`Remover ${t.nome || titulo}`}
            >
              <Icone nome="lixo" />
            </button>
          </div>
          <textarea
            className="editor-monstro__area"
            rows={linhasDe(t.texto)}
            value={t.texto}
            onChange={(e) => trocar(i, { texto: e.target.value })}
            aria-label={`${titulo}: texto de ${t.nome || i + 1}`}
            placeholder="Ataque Corpo a Corpo com Arma: +4 para acertar, alcance 1,5 m, um alvo. Acerto: 5 (1d6 + 2) de dano cortante."
          />
        </details>
      ))}
      <div>
        <button
          type="button"
          className="botao"
          onClick={() => {
            marcar(itens.length, true)
            aoMudar([...itens, { nome: '', texto: '' }])
          }}
        >
          <Icone nome="mais" />
          Adicionar
        </button>
      </div>
    </section>
  )
}

/**
 * Número editável sem brigar com quem digita: guarda o texto enquanto a pessoa escreve
 * (campo vazio, "-") e só aplica limites ao sair do campo.
 */
function CampoNumero({
  valor,
  aoMudar,
  min = -99,
  max = 999,
  vazio = false,
  rotulo,
}: {
  valor: number | undefined
  aoMudar: (v: number | undefined) => void
  min?: number
  max?: number
  vazio?: boolean
  rotulo?: string
}) {
  const [rascunho, setRascunho] = useState<string | null>(null)
  const limitar = (n: number) => Math.max(min, Math.min(max, Math.trunc(n)))
  return (
    <input
      type="text"
      inputMode="numeric"
      className="numeros"
      aria-label={rotulo}
      value={rascunho ?? (valor === undefined ? '' : String(valor))}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d-]/g, '')
        setRascunho(t)
        const n = Number(t)
        if (t !== '' && t !== '-' && Number.isFinite(n) && n >= min && n <= max) aoMudar(n)
      }}
      onBlur={() => {
        if (rascunho === null) return
        const n = Number(rascunho)
        if (rascunho === '' || rascunho === '-') aoMudar(vazio ? undefined : valor)
        else if (Number.isFinite(n)) aoMudar(limitar(n))
        setRascunho(null)
      }}
    />
  )
}
