import { Component, computed, signal } from '@angular/core';
import { Evento } from './ingresso';
import { Fileira, desenhar } from './mapa';

const MAXIMO_DE_FILEIRAS = 26;
const MAXIMO_POR_FILEIRA = 60;

const serie = (quantos: number) => Array.from({ length: quantos }, (_, i) => i + 1);
const letra = (i: number) => String.fromCharCode(65 + i);
const moeda = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

@Component({
  selector: 'app-evento',
  templateUrl: './evento.html',
  styleUrl: './evento.css',
})
export class NovoEvento {
  protected readonly eventos = signal<Evento[]>([]);
  /** Nulo é um evento novo. */
  protected readonly id = signal<string | null>(null);
  /** O mapa gravado do evento em edição, com o que já foi vendido. */
  private readonly gravado = signal<Fileira[] | null>(null);

  protected readonly campos = signal({
    nome: '',
    data: '',
    hora: '',
    local: '',
    fileiras: '',
    porFileira: '',
    preco: '',
  });
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly aviso = signal('');
  protected readonly salvo = signal(false);

  protected readonly atual = computed(() => this.eventos().find((e) => e.id === this.id()));

  private readonly quantidades = computed(() => {
    const fileiras = Number(this.campos().fileiras);
    const porFileira = Number(this.campos().porFileira);
    const valido = (n: number, maximo: number) => Number.isInteger(n) && n >= 1 && n <= maximo;
    return valido(fileiras, MAXIMO_DE_FILEIRAS) && valido(porFileira, MAXIMO_POR_FILEIRA)
      ? { fileiras, porFileira }
      : null;
  });

  /** O menor desenho que ainda contém tudo o que foi vendido. */
  protected readonly minimo = computed(() => {
    let fileiras = 0;
    let porFileira = 0;
    this.gravado()?.forEach((fileira, i) => {
      for (const lugar of fileira.lugares.filter((l) => l.vendido)) {
        fileiras = Math.max(fileiras, i + 1);
        porFileira = Math.max(porFileira, lugar.numero);
      }
    });
    return fileiras ? { fileiras, porFileira } : null;
  });

  /** O mapa do que está digitado. Vendidos que ficariam de fora continuam nele, marcados. */
  private readonly desenho = computed(() => {
    const quantidades = this.quantidades();
    if (!quantidades) return null;
    const { fileiras, porFileira } = quantidades;
    const gravado = this.gravado();
    const presos = new Set<string>();

    const mudou =
      !gravado ||
      fileiras !== gravado.length ||
      porFileira !== Math.max(...gravado.map((f) => f.lugares.length));
    if (!mudou) return { linhas: gravado, presos };

    const ultimaVendida = this.minimo()?.fileiras ?? 0;
    const linhas: Fileira[] = Array.from(
      { length: Math.max(fileiras, ultimaVendida) },
      (_, i) => {
        const vendidos = new Set(
          gravado?.[i]?.lugares.filter((l) => l.vendido).map((l) => l.numero),
        );
        const dentro = i < fileiras ? serie(porFileira) : [];
        const fora = [...vendidos].filter((n) => !dentro.includes(n)).sort((a, b) => a - b);
        fora.forEach((n) => presos.add(`${letra(i)}-${n}`));
        return {
          letra: letra(i),
          preco: 0,
          lugares: [...dentro, ...fora].map((numero) => ({ numero, vendido: vendidos.has(numero) })),
        };
      },
    );
    return { linhas, presos };
  });

  protected readonly planta = computed(() => {
    const desenho = this.desenho();
    return desenho && { ...desenhar(desenho.linhas), presos: desenho.presos };
  });

  protected readonly resumo = computed(() => {
    const desenho = this.desenho();
    if (!desenho || desenho.presos.size) return '';
    const total = desenho.linhas.reduce((soma, f) => soma + f.lugares.length, 0);
    const preco = Number(this.campos().preco);
    if (this.campos().preco === '' || !(preco >= 0)) return `${total} lugares`;
    const frente = this.atual()?.frenteMaisCara
      ? ' (o terço da frente custa 40% a mais)'
      : '';
    return `${total} lugares a ${moeda(preco)}${frente}`;
  });

  protected readonly completo = computed(() => {
    const c = this.campos();
    return (
      !!(c.nome.trim() && c.data && c.hora && c.local.trim() && c.preco !== '') &&
      Number(c.preco) >= 0 &&
      !!this.quantidades() &&
      !this.desenho()?.presos.size
    );
  });

  constructor() {
    this.iniciar();
  }

  private async iniciar() {
    await this.carregarLista();
    const pedido = new URLSearchParams(location.search).get('id');
    if (this.eventos().some((e) => e.id === pedido)) this.escolher(pedido);
  }

  private async carregarLista() {
    try {
      const resposta = await fetch('/Eventos/Lista');
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      this.eventos.set(await resposta.json());
    } catch (erro) {
      console.error(erro);
      this.aviso.set('Não foi possível carregar os eventos. Recarregue a página.');
    }
  }

  protected async escolher(id: string | null) {
    this.id.set(id);
    this.gravado.set(null);
    this.aviso.set('');
    this.salvo.set(false);
    history.replaceState(null, '', id ? `/Evento?id=${id}` : '/Evento');

    const evento = this.atual();
    if (!evento) {
      this.campos.set({
        nome: '',
        data: '',
        hora: '',
        local: '',
        fileiras: '',
        porFileira: '',
        preco: '',
      });
      return;
    }

    this.carregando.set(true);
    try {
      const resposta = await fetch(`/Eventos/Mapa/${evento.id}`);
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      const mapa: Fileira[] = await resposta.json();
      if (this.id() !== evento.id) return;
      this.gravado.set(mapa);
      const [data, hora] = evento.data.split('T');
      this.campos.set({
        nome: evento.nome,
        data,
        hora: hora.slice(0, 5),
        local: evento.local,
        fileiras: String(mapa.length),
        porFileira: String(Math.max(...mapa.map((f) => f.lugares.length))),
        preco: String(evento.preco),
      });
    } catch (erro) {
      // Sem o mapa não dá para saber o que foi vendido: não deixa editar.
      console.error(erro);
      this.id.set(null);
      this.aviso.set('Não foi possível abrir o evento. Tente de novo.');
    } finally {
      this.carregando.set(false);
    }
  }

  protected digitar(campo: keyof ReturnType<typeof this.campos>, evento: Event) {
    const valor = (evento.target as HTMLInputElement).value;
    this.campos.update((c) => ({ ...c, [campo]: valor }));
    this.salvo.set(false);
    this.aviso.set('');
  }

  protected async salvar(envio: Event) {
    envio.preventDefault();
    if (!this.completo() || this.salvando()) return;
    const c = this.campos();

    this.salvando.set(true);
    this.aviso.set('');
    try {
      const resposta = await fetch('/Evento/Salvar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: this.id(),
          nome: c.nome,
          data: c.data,
          hora: c.hora,
          local: c.local,
          fileiras: Number(c.fileiras),
          porFileira: Number(c.porFileira),
          preco: Number(c.preco),
        }),
      });
      if (resposta.status === 400 || resposta.status === 409) {
        const motivo = await resposta.text();
        // Uma venda feita enquanto editava muda o que pode sair: recarrega o mapa.
        if (resposta.status === 409) await this.escolher(this.id());
        this.aviso.set(motivo);
        return;
      }
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);

      const salvo: Evento = await resposta.json();
      await this.carregarLista();
      await this.escolher(salvo.id);
      this.salvo.set(true);
    } catch (erro) {
      console.error(erro);
      this.aviso.set('Não foi possível salvar. Confira a lista de eventos antes de tentar de novo.');
    } finally {
      this.salvando.set(false);
    }
  }
}
