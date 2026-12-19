import { Component, computed, signal } from '@angular/core';
import { Evento, Ingresso } from './ingresso';
import { Mapa } from './mapa';

@Component({
  imports: [Ingresso, Mapa],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
  host: { '(window:hashchange)': 'navegar()' },
})
export class App {
  protected readonly eventos = signal<Evento[] | null>(null);
  protected readonly falhou = signal(false);
  /** O endereço (#evento-3) guarda o evento aberto, então o Voltar do navegador funciona. */
  private readonly endereco = signal(location.hash);
  protected readonly aberto = computed(() =>
    this.eventos()?.find((e) => `#evento-${e.id}` === this.endereco()),
  );

  constructor() {
    this.carregar();
  }

  protected navegar() {
    this.endereco.set(location.hash);
    window.scrollTo(0, 0);
  }

  protected async carregar() {
    try {
      const resposta = await fetch('/Eventos/Lista');
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      this.eventos.set(await resposta.json());
    } catch (erro) {
      console.error(erro);
      this.falhou.set(true);
    }
  }
}
