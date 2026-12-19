import {
  Component,
  ElementRef,
  OnInit,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Emitido, IngressoEmitido } from './emitido';
import { Evento } from './ingresso';

interface Comprador {
  id: string;
  nome: string;
  email: string | null;
}

export interface Fileira {
  letra: string;
  preco: number;
  lugares: { numero: number; vendido: boolean }[];
}

interface Poltrona {
  chave: string;
  letra: string;
  numero: number;
  preco: number;
  vendido: boolean;
  x: number;
  y: number;
}

const ENTRE_LUGARES = 30;
const ENTRE_FILEIRAS = 34;
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Fileiras em arco em volta do palco, que fica no alto. */
export function desenhar(fileiras: Fileira[]) {
  const maior = Math.max(...fileiras.map((f) => f.lugares.length));
  const primeiroRaio = Math.max(240, maior * 13);
  const ponto = (raio: number, angulo: number) => ({
    x: raio * Math.sin(angulo),
    y: raio * Math.cos(angulo),
  });

  const linhas = fileiras.map((fileira, f) => {
    const raio = primeiroRaio + f * ENTRE_FILEIRAS;
    const passo = ENTRE_LUGARES / raio;
    const metade = (passo * (fileira.lugares.length - 1)) / 2;
    const poltronas: Poltrona[] = fileira.lugares.map((lugar, i) => ({
      ...lugar,
      ...ponto(raio, i * passo - metade),
      chave: `${fileira.letra}-${lugar.numero}`,
      letra: fileira.letra,
      preco: fileira.preco,
    }));
    const pontas = [ponto(raio, -metade - passo * 1.2), ponto(raio, metade + passo * 1.2)];
    return { letra: fileira.letra, poltronas, pontas };
  });

  const pontos = linhas.flatMap((l) => [...l.poltronas, ...l.pontas]);
  const meiaLargura = Math.max(170, ...pontos.map((p) => Math.abs(p.x))) + 24;
  const topo = Math.min(...pontos.map((p) => p.y)) - 100;
  const fundo = Math.max(...pontos.map((p) => p.y)) + 30;
  const palco = Math.min(meiaLargura - 30, 260);

  return {
    linhas,
    esquerda: -meiaLargura,
    topo,
    largura: meiaLargura * 2,
    altura: fundo - topo,
    palco: `M${-palco} ${topo + 8} H${palco} V${topo + 40} Q0 ${topo + 76} ${-palco} ${topo + 40} Z`,
  };
}

@Component({
  imports: [Emitido],
  selector: 'app-mapa',
  templateUrl: './mapa.html',
  styleUrl: './mapa.css',
})
export class Mapa implements OnInit {
  readonly evento = input.required<Evento>();

  private readonly rolagem = viewChild<ElementRef<HTMLElement>>('rolagem');
  private readonly fileiras = signal<Fileira[] | null>(null);
  protected readonly falhou = signal(false);
  protected readonly planta = computed(() => {
    const fileiras = this.fileiras();
    return fileiras && desenhar(fileiras);
  });

  protected readonly escolhidos = signal<ReadonlyMap<string, Poltrona>>(new Map());
  protected readonly lista = computed(() => [...this.escolhidos().values()]);
  protected readonly total = computed(() =>
    moeda.format(this.lista().reduce((soma, p) => soma + p.preco, 0)),
  );

  /** Lugar sob o mouse ou com o foco do teclado. */
  protected readonly apontado = signal<Poltrona | null>(null);
  /** O único lugar que entra na ordem do Tab; as setas andam entre os outros. */
  protected readonly atual = signal('A-1');

  protected readonly dica = computed(() => {
    const p = this.apontado();
    const planta = this.planta();
    if (!p || !planta) return null;
    const limite = -planta.esquerda - 92;
    return {
      x: Math.max(-limite, Math.min(limite, p.x)),
      y: p.y - 70,
      titulo: `Fileira ${p.letra}, lugar ${p.numero}`,
      detalhe: `${this.preco(p)} · ${this.situacao(p)}`,
    };
  });

  constructor() {
    // Mapa mais largo que a tela começa centralizado.
    effect(() => {
      const caixa = this.rolagem()?.nativeElement;
      if (caixa) {
        requestAnimationFrame(() => (caixa.scrollLeft = (caixa.scrollWidth - caixa.clientWidth) / 2));
      }
    });
  }

  /** Avisa que a venda saiu, para a lista de eventos se atualizar. */
  readonly vendeu = output<void>();

  /** O comprador vem do cadastro de clientes do ERP: a pessoa busca e escolhe. */
  protected readonly busca = signal('');
  protected readonly clientes = signal<Comprador[]>([]);
  protected readonly comprador = signal<Comprador | null>(null);

  protected readonly enviando = signal(false);
  protected readonly aviso = signal('');
  protected readonly emitidos = signal<IngressoEmitido[]>([]);

  ngOnInit() {
    this.carregarMapa();
  }

  private async carregarMapa() {
    try {
      const resposta = await fetch(`/Eventos/Mapa/${this.evento().id}`);
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      this.fileiras.set(await resposta.json());
    } catch (erro) {
      console.error(erro);
      this.falhou.set(true);
    }
  }

  protected async buscar(texto: string) {
    this.busca.set(texto);
    this.comprador.set(null);
    try {
      const resposta = await fetch(`/Eventos/Clientes?busca=${encodeURIComponent(texto)}`);
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      const clientes: Comprador[] = await resposta.json();
      // Uma resposta atrasada não troca a lista do que já foi digitado depois.
      if (this.busca() === texto) this.clientes.set(clientes);
    } catch (erro) {
      console.error(erro);
      this.aviso.set('Não foi possível buscar no cadastro de clientes.');
    }
  }

  protected escolherCliente(id: string) {
    this.comprador.set(this.clientes().find((c) => c.id === id) ?? null);
  }

  protected async confirmar(envio: Event) {
    envio.preventDefault();
    const comprador = this.comprador();
    if (!comprador || !this.lista().length || this.enviando()) return;

    this.enviando.set(true);
    this.aviso.set('');
    try {
      const resposta = await fetch('/Eventos/Vender', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventoId: this.evento().id,
          clienteId: comprador.id,
          lugares: this.lista().map((p) => p.chave),
        }),
      });

      if (resposta.status === 409) {
        // Alguém vendeu antes: atualiza o mapa para a pessoa escolher de novo.
        this.escolhidos.set(new Map());
        this.aviso.set('Um dos lugares acabou de ser vendido. Escolha novamente.');
        await this.carregarMapa();
        return;
      }
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);

      this.emitidos.set(await resposta.json());
      this.escolhidos.set(new Map());
      this.vendeu.emit();
      window.scrollTo(0, 0);
    } catch (erro) {
      console.error(erro);
      this.aviso.set('Não foi possível confirmar a venda. Confira o mapa antes de tentar de novo.');
      await this.carregarMapa();
    } finally {
      this.enviando.set(false);
    }
  }

  protected imprimir() {
    window.print();
  }

  protected venderMais() {
    this.emitidos.set([]);
    this.busca.set('');
    this.clientes.set([]);
    this.comprador.set(null);
    this.apontado.set(null);
    this.fileiras.set(null);
    this.carregarMapa();
  }

  protected preco(p: Poltrona) {
    return moeda.format(p.preco);
  }

  protected situacao(p: Poltrona) {
    if (p.vendido) return 'vendido';
    return this.escolhidos().has(p.chave) ? 'escolhido' : 'livre';
  }

  protected descrever(p: Poltrona) {
    return `Fileira ${p.letra}, lugar ${p.numero}, ${this.preco(p)}, ${this.situacao(p)}`;
  }

  protected apontar(p: Poltrona) {
    this.apontado.set(p);
  }

  protected focar(p: Poltrona) {
    this.atual.set(p.chave);
    this.apontado.set(p);
  }

  protected alternar(p: Poltrona) {
    this.apontado.set(p);
    if (p.vendido) return;
    const novos = new Map(this.escolhidos());
    if (!novos.delete(p.chave)) novos.set(p.chave, p);
    this.escolhidos.set(novos);
  }

  protected teclar(evento: KeyboardEvent, f: number, i: number) {
    const linhas = this.planta()!.linhas;
    const fileira = linhas[f].poltronas;

    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      this.alternar(fileira[i]);
      return;
    }

    // Para cima ou para baixo, mantém a posição relativa na fileira.
    const vizinha = (outra: number) => {
      const alvo = linhas[outra]?.poltronas;
      return alvo?.[Math.round((i / Math.max(1, fileira.length - 1)) * (alvo.length - 1))];
    };
    const destinos: Record<string, () => Poltrona | undefined> = {
      ArrowLeft: () => fileira[i - 1],
      ArrowRight: () => fileira[i + 1],
      ArrowUp: () => vizinha(f - 1),
      ArrowDown: () => vizinha(f + 1),
      Home: () => fileira[0],
      End: () => fileira[fileira.length - 1],
    };
    if (!(evento.key in destinos)) return;
    evento.preventDefault();
    const destino = destinos[evento.key]();
    if (destino) document.getElementById(`lugar-${destino.chave}`)?.focus();
  }
}
