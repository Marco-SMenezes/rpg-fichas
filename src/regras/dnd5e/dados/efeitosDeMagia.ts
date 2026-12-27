/**
 * Números das magias do SRD 5.1 que a ficha rola (ataque, resistência, dano, cura e o aumento por espaço).
 * Magias de outros livros trazem o mesmo campo `efeito` nos dados da nuvem.
 */
import type { EfeitoDeMagia } from '../tipos'

export const EFEITOS_DE_MAGIA: Record<string, EfeitoDeMagia> = {
  // Truques
  orientacao: { dano: '1d4', rotuloDano: 'Bônus' },
  'chama-sagrada': { teste: 'des', dano: '1d8', tipoDano: 'radiante', truque: 'dados' },
  'criar-chamas': { ataque: true, dano: '1d8', tipoDano: 'fogo', truque: 'dados' },
  'espirro-acido': { teste: 'des', dano: '1d6', tipoDano: 'ácido', truque: 'dados' },
  'raio-de-fogo': { ataque: true, dano: '1d10', tipoDano: 'fogo', truque: 'dados' },
  'raio-de-gelo': { ataque: true, dano: '1d8', tipoDano: 'frio', truque: 'dados' },
  'rajada-mistica': { ataque: true, dano: '1d10', tipoDano: 'energia', projeteis: 1, truque: 'raios' },
  'rajada-de-veneno': { teste: 'con', dano: '1d12', tipoDano: 'veneno', truque: 'dados' },
  'toque-arrepiante': { ataque: true, dano: '1d8', tipoDano: 'necrótico', truque: 'dados' },
  'toque-chocante': { ataque: true, dano: '1d8', tipoDano: 'elétrico', truque: 'dados' },
  'zombaria-viciosa': { teste: 'sab', dano: '1d4', tipoDano: 'psíquico', truque: 'dados' },
  // 1º nível
  bencao: { dano: '1d4', rotuloDano: 'Bônus' },
  'marca-do-cacador': { dano: '1d6', tipoDano: 'da arma', rotuloDano: 'Extra por acerto' },
  'misseis-magicos': { dano: '1d4+1', tipoDano: 'energia', projeteis: 3, projeteisPorNivel: 1 },
  'maos-flamejantes': { teste: 'des', dano: '3d6', tipoDano: 'fogo', metade: true, porNivel: '1d6' },
  'onda-trovejante': { teste: 'con', dano: '2d8', tipoDano: 'trovejante', metade: true, porNivel: '1d8' },
  'infringir-ferimentos': { ataque: true, dano: '3d10', tipoDano: 'necrótico', porNivel: '1d10' },
  'raio-guiador': { ataque: true, dano: '4d6', tipoDano: 'radiante', porNivel: '1d6' },
  'repreensao-infernal': { teste: 'des', dano: '2d10', tipoDano: 'fogo', metade: true, porNivel: '1d10' },
  'curar-ferimentos': { cura: '1d8', somaMod: true, porNivel: '1d8' },
  'palavra-curativa': { cura: '1d4', somaMod: true, porNivel: '1d4' },
  'vitalidade-falsa': { cura: '1d4+4', porNivel: '5', rotuloCura: 'PV temporários' },
  sono: { dano: '5d8', porNivel: '2d8', tipoDano: 'de PV afetados', rotuloDano: 'Total' },
  'leque-cromatico': { dano: '6d10', porNivel: '2d10', tipoDano: 'de PV afetados', rotuloDano: 'Total' },
  // 2º nível
  'raio-ardente': { ataque: true, dano: '2d6', tipoDano: 'fogo', projeteis: 3, projeteisPorNivel: 1 },
  'flecha-acida-de-melf': { ataque: true, dano: '4d4', tipoDano: 'ácido', porNivel: '1d4', segundo: { dano: '2d4', tipoDano: 'ácido', rotulo: 'No fim do próximo turno', porNivel: '1d4' } },
  despedacar: { teste: 'con', dano: '3d8', tipoDano: 'trovejante', metade: true, porNivel: '1d8' },
  'esfera-flamejante': { teste: 'des', dano: '2d6', tipoDano: 'fogo', metade: true, porNivel: '1d6' },
  'lamina-flamejante': { ataque: true, dano: '3d6', tipoDano: 'fogo', porNivel: '1d6', acada: 2 },
  'raio-lunar': { teste: 'con', metade: true, dano: '2d10', tipoDano: 'radiante', porNivel: '1d10' },
  'arma-espiritual': { ataque: true, dano: '1d8', tipoDano: 'energia', somaMod: true, porNivel: '1d8', acada: 2 },
  'oracao-curativa': { cura: '2d8', somaMod: true, porNivel: '1d8' },
  // 3º nível
  'bola-de-fogo': { teste: 'des', dano: '8d6', tipoDano: 'fogo', metade: true, porNivel: '1d6' },
  relampago: { teste: 'des', dano: '8d6', tipoDano: 'elétrico', metade: true, porNivel: '1d6' },
  'convocar-relampagos': { teste: 'des', dano: '3d10', tipoDano: 'elétrico', metade: true, porNivel: '1d10' },
  'toque-vampirico': { ataque: true, dano: '3d6', tipoDano: 'necrótico', porNivel: '1d6' },
  'palavra-curativa-em-massa': { cura: '1d4', somaMod: true, porNivel: '1d4' },
  // 4º nível
  'tempestade-de-gelo': { teste: 'des', dano: '2d8+4d6', tipoDano: 'concussão e frio', metade: true, porNivel: '1d8' },
  'muralha-de-fogo': { teste: 'des', dano: '5d8', tipoDano: 'fogo', metade: true, porNivel: '1d8' },
  malogro: { teste: 'con', dano: '8d8', tipoDano: 'necrótico', metade: true, porNivel: '1d8' },
  // 5º nível
  'cone-de-frio': { teste: 'con', dano: '8d8', tipoDano: 'frio', metade: true, porNivel: '1d8' },
  'coluna-de-chamas': { teste: 'des', dano: '4d6+4d6', tipoDano: 'fogo e radiante', metade: true, porNivel: '1d6' },
  'curar-ferimentos-em-massa': { cura: '3d8', somaMod: true, porNivel: '1d8' },
  'nevoa-mortal': { teste: 'con', dano: '5d8', tipoDano: 'veneno', metade: true, porNivel: '1d8' },
  // 6º nível
  'corrente-de-relampagos': { teste: 'des', dano: '10d8', tipoDano: 'elétrico', metade: true },
  'cura-completa': { cura: '70', porNivel: '10' },
  desintegrar: { teste: 'des', dano: '10d6+40', tipoDano: 'energia', porNivel: '3d6' },
  'circulo-da-morte': { teste: 'con', dano: '8d6', tipoDano: 'necrótico', metade: true, porNivel: '2d6' },
  'esfera-congelante-de-otiluke': { teste: 'con', dano: '10d6', tipoDano: 'frio', metade: true, porNivel: '1d6' },
  'raio-solar': { teste: 'con', dano: '6d8', tipoDano: 'radiante', metade: true },
  'doenca-plena': { teste: 'con', dano: '14d6', tipoDano: 'necrótico', metade: true },
  // 7º ao 9º nível
  regeneracao: { cura: '4d8+15' },
  'bola-de-fogo-controlavel': { teste: 'des', dano: '12d6', tipoDano: 'fogo', metade: true, porNivel: '1d6' },
  'dedo-da-morte': { teste: 'con', dano: '7d8+30', tipoDano: 'necrótico', metade: true },
  'tempestade-de-fogo': { teste: 'des', dano: '7d10', tipoDano: 'fogo', metade: true },
  'explosao-solar': { teste: 'con', dano: '12d6', tipoDano: 'radiante', metade: true },
  'nuvem-incendiaria': { teste: 'des', dano: '10d8', tipoDano: 'fogo', metade: true },
  'chuva-de-meteoros': { teste: 'des', dano: '20d6+20d6', tipoDano: 'fogo e concussão', metade: true },
  'cura-completa-em-massa': { cura: '700' },
}
