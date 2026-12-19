// Confere o gerador de front/src/app/qr.ts contra a ISO/IEC 18004.
import { pathToFileURL } from 'node:url';
const { gerarQr, palavrasDeCorrecao } = await import(pathToFileURL(process.argv[2]));

let falhas = 0;
const conferir = (nome, ok) => {
  if (!ok) falhas++;
  console.log(`  ${ok ? 'OK    ' : 'FALHOU'} ${nome}`);
};

// Exemplo do Anexo I da norma: "01234567" na versão 1-M.
const hexa = (texto) => texto.split(' ').map((par) => parseInt(par, 16));
const DADOS_DA_NORMA = hexa('10 20 0C 56 61 80 EC 11 EC 11 EC 11 EC 11 EC 11');
const CORRECAO_DA_NORMA = hexa('A5 24 D4 C1 ED 36 C7 87 2C 55');
conferir('correção de erro igual à do exemplo do Anexo I',
  palavrasDeCorrecao(DADOS_DA_NORMA, 10).join() === CORRECAO_DA_NORMA.join());

// Tabela de formato da norma para a correção Q, máscaras 0 a 7.
const FORMATOS = ['011010101011111', '011000001101000', '011111100110001', '011101000000110',
  '010010010110100', '010000110000011', '010111011011010', '010101111101101'];
// Máscaras da norma, com i = linha e j = coluna.
const MASCARAS = [(i, j) => (i + j) % 2, (i) => i % 2, (i, j) => j % 3, (i, j) => (i + j) % 3,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2, (i, j) => ((i * j) % 2) + ((i * j) % 3),
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2, (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2];
const ALFANUMERICO = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

// Corpo GF(256), para conferir os síndromes do Reed-Solomon sem usar o gerador.
const exp = [], log = [];
for (let i = 0, v = 1; i < 255; i++) { exp[i] = v; log[v] = i; v <<= 1; if (v > 255) v ^= 0x11d; }
const reedSolomonFecha = (palavras, quantas) => Array.from({ length: quantas }, (_, i) =>
  palavras.reduce((soma, p) => (soma ? exp[(log[soma] + i) % 255] : 0) ^ p, 0)).every((s) => s === 0);

// Desenhos fixos da versão 2.
const LOCALIZADOR = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];
const ALINHAMENTO = ['11111', '10001', '10101', '10001', '11111'];
const desenhoEm = (m, linha, coluna, desenho) =>
  desenho.every((faixa, i) => [...faixa].every((bit, j) => m[linha + i][coluna + j] === (bit === '1')));
const temPadroes = (m) =>
  [[0, 0], [0, 18], [18, 0]].every(([l, c]) => desenhoEm(m, l, c, LOCALIZADOR)) &&
  desenhoEm(m, 16, 16, ALINHAMENTO) &&
  [8, 9, 10, 11, 12, 13, 14, 15, 16].every((i) => m[6][i] === (i % 2 === 0) && m[i][6] === (i % 2 === 0)) &&
  m[17][8];

const reservado = (l, c) =>
  (l <= 8 && (c <= 8 || c >= 17)) || (l >= 17 && c <= 8) || l === 6 || c === 6 ||
  (l >= 16 && l <= 20 && c >= 16 && c <= 20);

/** Leitor escrito à parte: da matriz de volta ao texto. */
function ler(m) {
  const juntar = (posicoes) => posicoes.map(([l, c]) => (m[l][c] ? '1' : '0')).join('');
  const copia1 = juntar([[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]]);
  const copia2 = juntar([[24,8],[23,8],[22,8],[21,8],[20,8],[19,8],[18,8],[8,17],[8,18],[8,19],[8,20],[8,21],[8,22],[8,23],[8,24]]);
  const mascara = FORMATOS.indexOf(copia1);
  if (mascara < 0 || copia1 !== copia2) throw new Error('formato inválido');

  const bits = [];
  let sobe = true;
  for (let coluna = 24; coluna > 0; coluna -= 2) {
    if (coluna === 6) coluna--;
    for (let passo = 0; passo < 25; passo++) {
      const linha = sobe ? 24 - passo : passo;
      for (const c of [coluna, coluna - 1]) {
        if (!reservado(linha, c)) bits.push(m[linha][c] !== (MASCARAS[mascara](linha, c) === 0) ? 1 : 0);
      }
    }
    sobe = !sobe;
  }
  const palavras = Array.from({ length: 44 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  if (!reedSolomonFecha(palavras, 22)) throw new Error('Reed-Solomon não fecha');

  let posicao = 0;
  const tirar = (n) => parseInt(bits.slice(posicao, (posicao += n)).join(''), 2);
  if (tirar(4) !== 2) throw new Error('modo diferente de alfanumérico');
  const tamanho = tirar(9);
  let texto = '';
  while (texto.length + 1 < tamanho) {
    const valor = tirar(11);
    texto += ALFANUMERICO[Math.floor(valor / 45)] + ALFANUMERICO[valor % 45];
  }
  if (texto.length < tamanho) texto += ALFANUMERICO[tirar(6)];
  return texto;
}

const sorteio = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const grupo = () => Array.from({ length: 5 }, () => sorteio[Math.floor(Math.random() * 32)]).join('');
let desenhos = true;
let leituras = true;
for (let n = 0; n < 500; n++) {
  const codigo = [grupo(), grupo(), grupo(), grupo()].join('-');
  const matriz = gerarQr(codigo);
  desenhos &&= matriz.length === 25 && temPadroes(matriz);
  try { leituras &&= ler(matriz) === codigo; } catch { leituras = false; }
}
conferir('500 códigos com os padrões fixos da versão 2 nos lugares da norma', desenhos);
conferir('500 códigos lidos de volta, com formato da tabela da norma e Reed-Solomon fechando', leituras);

process.exit(falhas ? 1 : 0);
