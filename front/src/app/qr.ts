/*
 * QR Code conforme a ISO/IEC 18004, só no formato que o ingresso usa:
 * versão 2 (25 × 25), correção de erro Q e modo alfanumérico (até 29 caracteres).
 */

const LADO = 25;
const PALAVRAS_DE_DADOS = 22;
const PALAVRAS_DE_CORRECAO = 22;
const ALFANUMERICO = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** Condições das máscaras 0 a 7 (x = coluna, y = linha). */
const MASCARAS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Texto em palavras de dados: modo, tamanho, caracteres, terminador e preenchimento. */
export function palavrasDeDados(texto: string, total = PALAVRAS_DE_DADOS): number[] {
  const bits: number[] = [];
  const juntar = (valor: number, tamanho: number) => {
    for (let i = tamanho - 1; i >= 0; i--) bits.push((valor >>> i) & 1);
  };
  const valores = [...texto].map((c) => {
    const valor = ALFANUMERICO.indexOf(c);
    if (valor < 0) throw new Error(`Caractere fora do modo alfanumérico: ${c}`);
    return valor;
  });

  juntar(0b0010, 4);
  juntar(valores.length, 9);
  for (let i = 0; i < valores.length; i += 2) {
    if (i + 1 < valores.length) juntar(valores[i] * 45 + valores[i + 1], 11);
    else juntar(valores[i], 6);
  }
  if (bits.length > total * 8) throw new Error('Texto longo demais para este QR Code.');

  juntar(0, Math.min(4, total * 8 - bits.length));
  juntar(0, (8 - (bits.length % 8)) % 8);
  const palavras: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    palavras.push(Number.parseInt(bits.slice(i, i + 8).join(''), 2));
  }
  for (let i = 0; palavras.length < total; i++) palavras.push(i % 2 ? 0x11 : 0xec);
  return palavras;
}

/** Multiplicação no corpo GF(256), com o polinômio 0x11D. */
function multiplicar(a: number, b: number): number {
  let produto = 0;
  for (let i = 7; i >= 0; i--) {
    produto = (produto << 1) ^ ((produto >>> 7) * 0x11d);
    produto ^= ((b >>> i) & 1) * a;
  }
  return produto;
}

/** Correção de erro Reed-Solomon: o resto da divisão dos dados pelo polinômio gerador. */
export function palavrasDeCorrecao(dados: number[], quantas = PALAVRAS_DE_CORRECAO): number[] {
  // Coeficientes do gerador, do maior grau para o menor, sem o primeiro (que é 1).
  const gerador = new Array<number>(quantas).fill(0);
  gerador[quantas - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < quantas; i++) {
    for (let j = 0; j < quantas; j++) {
      gerador[j] = multiplicar(gerador[j], raiz) ^ (gerador[j + 1] ?? 0);
    }
    raiz = multiplicar(raiz, 2);
  }

  const resto = new Array<number>(quantas).fill(0);
  for (const palavra of dados) {
    const fator = palavra ^ resto.shift()!;
    resto.push(0);
    gerador.forEach((coeficiente, i) => (resto[i] ^= multiplicar(coeficiente, fator)));
  }
  return resto;
}

/** Os 15 bits de formato: correção Q (11) e máscara, protegidos por BCH. */
function bitsDeFormato(mascara: number): number {
  const dados = (0b11 << 3) | mascara;
  let resto = dados;
  for (let i = 0; i < 10; i++) resto = (resto << 1) ^ ((resto >>> 9) * 0x537);
  return ((dados << 10) | resto) ^ 0x5412;
}

/** Pontuação de penalidade da norma: quanto menor, mais fácil de ler. */
function penalidade(modulos: boolean[][]): number {
  const linhas = modulos.map((linha) => linha.map((escuro) => (escuro ? '1' : '0')).join(''));
  const colunas = modulos.map((_, x) => modulos.map((linha) => (linha[x] ? '1' : '0')).join(''));
  let pontos = 0;

  for (const faixa of [...linhas, ...colunas]) {
    // Cinco ou mais módulos iguais em sequência.
    for (const [sequencia] of faixa.matchAll(/0{5,}|1{5,}/g)) pontos += sequencia.length - 2;
    // Desenho parecido com o localizador, contando a margem clara.
    const comMargem = `0000${faixa}0000`;
    pontos += 40 * [...comMargem.matchAll(/(?=00001011101|10111010000)/g)].length;
  }

  // Blocos 2 × 2 de uma cor só.
  for (let y = 0; y < LADO - 1; y++) {
    for (let x = 0; x < LADO - 1; x++) {
      const cor = modulos[y][x];
      if (modulos[y][x + 1] === cor && modulos[y + 1][x] === cor && modulos[y + 1][x + 1] === cor) {
        pontos += 3;
      }
    }
  }

  // Desequilíbrio entre claros e escuros, em passos de 5%.
  const escuros = modulos.flat().filter(Boolean).length;
  pontos += 10 * Math.floor(Math.abs((escuros * 100) / (LADO * LADO) - 50) / 5);
  return pontos;
}

/** Matriz do QR Code, por [linha][coluna]; verdadeiro é módulo escuro. Sem a margem. */
export function gerarQr(texto: string): boolean[][] {
  const dados = palavrasDeDados(texto);
  const bits = [...dados, ...palavrasDeCorrecao(dados)].flatMap((palavra) =>
    Array.from({ length: 8 }, (_, i) => ((palavra >>> (7 - i)) & 1) === 1),
  );

  const modulos = Array.from({ length: LADO }, () => new Array<boolean>(LADO).fill(false));
  const fixos = Array.from({ length: LADO }, () => new Array<boolean>(LADO).fill(false));
  const fixar = (x: number, y: number, escuro: boolean) => {
    modulos[y][x] = escuro;
    fixos[y][x] = true;
  };
  const quadrado = (cx: number, cy: number, raio: number, claros: number[]) => {
    for (let y = Math.max(0, cy - raio); y <= Math.min(LADO - 1, cy + raio); y++) {
      for (let x = Math.max(0, cx - raio); x <= Math.min(LADO - 1, cx + raio); x++) {
        fixar(x, y, !claros.includes(Math.max(Math.abs(x - cx), Math.abs(y - cy))));
      }
    }
  };
  const formato = (mascara: number) => {
    const valor = bitsDeFormato(mascara);
    const bit = (i: number) => ((valor >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) fixar(8, i, bit(i));
    fixar(8, 7, bit(6));
    fixar(8, 8, bit(7));
    fixar(7, 8, bit(8));
    for (let i = 9; i < 15; i++) fixar(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) fixar(LADO - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) fixar(8, LADO - 15 + i, bit(i));
    fixar(8, LADO - 8, true); // módulo sempre escuro
  };

  // Padrões fixos: temporização, três localizadores, alinhamento e formato.
  for (let i = 0; i < LADO; i++) {
    fixar(6, i, i % 2 === 0);
    fixar(i, 6, i % 2 === 0);
  }
  quadrado(3, 3, 4, [2, 4]);
  quadrado(LADO - 4, 3, 4, [2, 4]);
  quadrado(3, LADO - 4, 4, [2, 4]);
  quadrado(18, 18, 2, [1]);
  formato(0); // reserva o lugar antes dos dados

  // Dados em ziguezague, de duas em duas colunas, da direita para a esquerda.
  let proximo = 0;
  for (let direita = LADO - 1; direita >= 1; direita -= 2) {
    if (direita === 6) direita = 5; // pula a coluna de temporização
    const subindo = ((direita + 1) & 2) === 0;
    for (let passo = 0; passo < LADO; passo++) {
      const y = subindo ? LADO - 1 - passo : passo;
      for (const x of [direita, direita - 1]) {
        if (!fixos[y][x]) modulos[y][x] = bits[proximo++] ?? false;
      }
    }
  }

  // Testa as oito máscaras e fica com a de menor penalidade.
  const mascarar = (mascara: number) => {
    for (let y = 0; y < LADO; y++) {
      for (let x = 0; x < LADO; x++) {
        if (!fixos[y][x] && MASCARAS[mascara](x, y)) modulos[y][x] = !modulos[y][x];
      }
    }
    formato(mascara);
  };
  let melhor = 0;
  let menor = Infinity;
  for (let mascara = 0; mascara < 8; mascara++) {
    mascarar(mascara);
    const pontos = penalidade(modulos);
    if (pontos < menor) [melhor, menor] = [mascara, pontos];
    mascarar(mascara); // aplicar de novo desfaz
  }
  mascarar(melhor);
  return modulos;
}
