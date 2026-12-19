import { Component, computed, input } from '@angular/core';

export interface Evento {
  id: string;
  categoria: string;
  nome: string;
  data: string;
  local: string;
  vendidos: number;
  lugares: number;
  preco: number;
  frenteMaisCara: boolean;
}

/** Furos de uma borda vertical, na ordem em que o traço passa por eles. */
function picote(x: number, subindo: boolean): string {
  const raio = 6;
  const centros = Array.from({ length: 10 }, (_, i) => 24.6 + i * 21.2);
  if (subindo) centros.reverse();
  const passo = subindo ? -raio : raio;
  return centros.map((c) => `V${c - passo} A${raio} ${raio} 0 0 0 ${x} ${c + passo}`).join(' ');
}

/** As duas partes do ingresso, separadas pelo picote em x = 340. */
export const CORPO = `M0 0 H328 A12 12 0 0 0 340 12 ${picote(340, false)} V228 A12 12 0 0 0 328 240 H0 ${picote(0, true)} Z`;
export const CANHOTO = `M352 0 H480 ${picote(480, false)} V240 H352 A12 12 0 0 0 340 228 ${picote(340, true)} V12 A12 12 0 0 0 352 0 Z`;

export function dataPorExtenso(iso: string): string {
  const data = new Date(iso);
  const minutos = data.getMinutes();
  return [
    `${parte(data, { weekday: 'short' })}, ${data.getDate()} ${parte(data, { month: 'short' })} ${data.getFullYear()}`,
    `${data.getHours()}h${minutos ? String(minutos).padStart(2, '0') : ''}`,
  ].join(' · ');
}

/** Quebra o nome em até duas linhas, porque texto em SVG não quebra sozinho. */
export function quebrar(texto: string, limite: number): string[] {
  const linhas: string[] = [];
  for (const palavra of texto.split(' ')) {
    const ultima = linhas.at(-1);
    if (ultima !== undefined && `${ultima} ${palavra}`.length <= limite) {
      linhas[linhas.length - 1] = `${ultima} ${palavra}`;
    } else {
      linhas.push(palavra);
    }
  }
  return linhas.length > 2 ? [linhas[0], linhas.slice(1).join(' ')] : linhas;
}

const numero = new Intl.NumberFormat('pt-BR');
const parte = (data: Date, opcoes: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', opcoes).format(data).replace('.', '');

@Component({
  selector: 'app-ingresso',
  templateUrl: './ingresso.html',
  styleUrl: './ingresso.css',
})
export class Ingresso {
  readonly evento = input.required<Evento>();

  protected readonly corpo = CORPO;
  protected readonly canhoto = CANHOTO;

  protected readonly nome = computed(() => quebrar(this.evento().nome, 18));
  protected readonly quando = computed(() => dataPorExtenso(this.evento().data));
  protected readonly vendidos = computed(() => numero.format(this.evento().vendidos));
  protected readonly lugares = computed(() => numero.format(this.evento().lugares));
  protected readonly esgotado = computed(() => this.evento().vendidos >= this.evento().lugares);
  protected readonly barra = computed(
    () => 100 * Math.min(1, this.evento().vendidos / this.evento().lugares),
  );
  protected readonly descricao = computed(() => {
    const e = this.evento();
    return `${e.nome}, ${this.quando()}, ${e.local}. ${this.vendidos()} de ${this.lugares()} lugares vendidos.`;
  });
}
