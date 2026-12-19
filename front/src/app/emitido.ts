import { Component, computed, input } from '@angular/core';
import { Evento, dataPorExtenso, quebrar } from './ingresso';
import { gerarQr } from './qr';

export interface IngressoEmitido {
  codigo: string;
  fileira: string;
  numero: number;
  preco: number;
  comprador: { nome: string; email: string | null };
}

/** Lado de um módulo do QR, nas unidades do desenho. */
const MODULO = 8;
/** A norma pede quatro módulos claros em volta. */
const MARGEM = 4;

/** Furos de um lado: `passo` segue o traço, e `onde` monta o comando até cada ponto. */
function furos(centros: number[], passo: number, onde: (posicao: number) => [string, string]) {
  return centros
    .map((c) => {
      const [ate] = onde(c - passo);
      const [, fim] = onde(c + passo);
      return `${ate} A${Math.abs(passo)} ${Math.abs(passo)} 0 0 0 ${fim}`;
    })
    .join(' ');
}

const serie = (inicio: number, quantos: number, salto: number) =>
  Array.from({ length: quantos }, (_, i) => inicio + i * salto);

// Ingresso em pé: corpo de 0 a 440, canhoto de 440 a 560, picote entre os dois.
const lado = (x: number) => (y: number): [string, string] => [`V${y}`, `${x} ${y}`];
const emY440 = (x: number): [string, string] => [`H${x}`, `${x} 440`];
const DO_CORPO = serie(30, 19, 21);
const DO_CANHOTO = serie(468, 4, 21);
const DO_PICOTE = serie(32, 14, 21.2);

const CORPO = `M0 0 H340 ${furos(DO_CORPO, 6, lado(340))} V428 A12 12 0 0 0 328 440 ${furos([...DO_PICOTE].reverse(), -6, emY440)} H12 A12 12 0 0 0 0 428 ${furos([...DO_CORPO].reverse(), -6, lado(0))} Z`;
const CANHOTO = `M12 440 ${furos(DO_PICOTE, 6, emY440)} H328 A12 12 0 0 0 340 452 ${furos(DO_CANHOTO, 6, lado(340))} V560 H0 ${furos([...DO_CANHOTO].reverse(), -6, lado(0))} V452 A12 12 0 0 0 12 440 Z`;

/** Ingresso de um lugar vendido, com o QR Code. O canhoto se destaca quando aparece. */
@Component({
  selector: 'app-emitido',
  templateUrl: './emitido.html',
  styleUrl: './emitido.css',
})
export class Emitido {
  readonly evento = input.required<Evento>();
  readonly ingresso = input.required<IngressoEmitido>();
  /** Posição na venda, para os canhotos se soltarem um depois do outro. */
  readonly ordem = input(0);

  protected readonly corpo = CORPO;
  protected readonly canhoto = CANHOTO;
  protected readonly ladoDoQr = (25 + 2 * MARGEM) * MODULO;
  protected readonly margemDoQr = MARGEM * MODULO;
  /** Um quadrado por módulo escuro, num caminho só. */
  protected readonly qr = computed(() =>
    gerarQr(this.ingresso().codigo)
      .flatMap((linha, y) =>
        linha.map((escuro, x) =>
          escuro ? `M${x * MODULO} ${y * MODULO}h${MODULO}v${MODULO}h-${MODULO}z` : '',
        ),
      )
      .join(''),
  );

  protected readonly nome = computed(() => quebrar(this.evento().nome, 20));
  protected readonly quando = computed(() => dataPorExtenso(this.evento().data));
  protected readonly comprador = computed(() => {
    const nome = this.ingresso().comprador.nome;
    return nome.length > 30 ? `${nome.slice(0, 29)}…` : nome;
  });
  protected readonly preco = computed(() =>
    this.ingresso().preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
  );
  protected readonly descricao = computed(() => {
    const i = this.ingresso();
    return `Ingresso de ${i.comprador.nome}: ${this.evento().nome}, fileira ${i.fileira}, lugar ${i.numero}, ${this.preco()}. QR Code do código ${i.codigo}.`;
  });
}
