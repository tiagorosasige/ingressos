import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Fileira, desenhar } from './mapa';

interface Dados {
  fileiras: Fileira[];
  entraram: string[];
}

const INTERVALO = 3000;

/** O mapa em miniatura: cada lugar acende quando a pessoa entra. */
@Component({
  selector: 'app-casa',
  templateUrl: './casa.html',
  styleUrl: './casa.css',
})
export class Casa {
  readonly eventoId = input.required<string>();
  /** Com a resposta na frente, o mapa espera: o lugar acende à vista de quem está na porta. */
  readonly pausada = input(false);

  private readonly dados = signal<(Dados & { eventoId: string }) | null>(null);
  protected readonly falhou = signal(false);

  protected readonly casa = computed(() => {
    const dados = this.dados();
    // Ao trocar de evento, não mostra o mapa do anterior.
    if (!dados || dados.eventoId !== this.eventoId()) return null;
    const planta = desenhar(dados.fileiras);
    const entraram = new Set(dados.entraram);
    const lugares = planta.linhas
      .flatMap((linha) => linha.poltronas)
      .map((p) => ({
        chave: p.chave,
        x: p.x,
        y: p.y,
        estado: entraram.has(p.chave) ? 'dentro' : p.vendido ? 'falta' : 'vazio',
      }));
    const vendidos = lugares.filter((l) => l.estado !== 'vazio').length;
    return { planta, lugares, entraram: entraram.size, faltam: vendidos - entraram.size };
  });

  constructor() {
    effect(() => {
      this.eventoId();
      if (!this.pausada()) untracked(() => this.carregar());
    });
    const relogio = setInterval(() => {
      if (!this.pausada()) this.carregar();
    }, INTERVALO);
    inject(DestroyRef).onDestroy(() => clearInterval(relogio));
  }

  private async carregar() {
    const eventoId = this.eventoId();
    try {
      const resposta = await fetch(`/Entrada/Casa/${eventoId}`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      const dados: Dados = await resposta.json();
      if (eventoId === this.eventoId() && !this.pausada()) this.dados.set({ ...dados, eventoId });
      this.falhou.set(false);
    } catch (erro) {
      console.error(erro);
      this.falhou.set(true);
    }
  }
}
