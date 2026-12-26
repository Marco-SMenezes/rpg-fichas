/** A porta vista de cima, encaixada na borda da casa: fechada no vão, aberta girada na dobradiça. */
import { arte } from '../../../mapas/arte'
import { U } from '../../../mapas/desenho'
import type { TipoDeEstilo, TipoDePorta } from '../../../mapas/mapa'

const TINTA = '#1b120a'

/** Puxador de ferro: uma barrinha de cada lado da folha. */
function Puxador({ x }: { x: number }) {
  return <path d={`M${x} -5.500h-5M${x} 5.500h-5`} fill="none" stroke={TINTA} strokeWidth={2.4} strokeLinecap="round" />
}

export function PortaDoMapa({ chave, tipo, aberta, estilo }: { chave: string; tipo: TipoDePorta; aberta: boolean; estilo: TipoDeEstilo }) {
  const [x, y, d] = chave.split(',')
  const dupla = tipo === 'dupla'
  const comPuxador = tipo !== 'secreta' && tipo !== 'grade'
  const w = dupla ? 11 : 22
  const folha = (
    <>
      {/* A imagem da folha tem um terço da largura em altura; a grossura fica a mesma em qualquer vão. */}
      <image href={arte(estilo, `porta-${tipo === 'dupla' ? 'madeira' : tipo}`)} y={-7} width={w} height={14} preserveAspectRatio="none" />
      {comPuxador && <Puxador x={w - 2} />}
    </>
  )
  return (
    <g
      className={`mapa__porta mapa__porta--${aberta ? 'aberta' : 'fechada'}`}
      transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}
    >
      {aberta && !dupla && <path d="M26 0A22 22 0 0 1 4 22" fill="none" stroke="#f4ecdd" strokeDasharray="3 2.500" opacity={0.8} />}
      <g transform={aberta ? 'translate(4,3) rotate(80)' : 'translate(4,0)'}>{folha}</g>
      {dupla && <g transform={aberta ? 'translate(26,3) rotate(100) scale(1,-1)' : 'translate(26,0) scale(-1,1)'}>{folha}</g>}
      {/* Batentes de pedra dos dois lados do vão. */}
      {[0, 30].map((bx) => (
        <image key={bx} href={arte(estilo, 'poste-pedra')} x={bx - 15} y={-30} width={30} height={60} preserveAspectRatio="none" />
      ))}
    </g>
  )
}

/** Janela na parede: caixilho de madeira e vidro, com os montantes. */
export function JanelaDoMapa({ chave, estilo }: { chave: string; estilo: TipoDeEstilo }) {
  const [x, y, d] = chave.split(',')
  return (
    <g className="mapa__janela" transform={`translate(${Number(x) * U},${Number(y) * U})${d === 'v' ? ' rotate(90)' : ''}`}>
      <image href={arte(estilo, 'janela')} y={-U / 4} width={U} height={U / 2} />
    </g>
  )
}
