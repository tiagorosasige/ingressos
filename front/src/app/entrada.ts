import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Casa } from './casa';
import { Evento } from './ingresso';

/** O leitor do navegador, que o TypeScript ainda não descreve. */
declare class BarcodeDetector {
  constructor(opcoes: { formats: string[] });
  static getSupportedFormats(): Promise<string[]>;
  detect(imagem: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

interface Resposta {
  situacao: 'liberado' | 'repetido' | 'desconhecido' | 'falha';
  hora?: string;
  eventoId?: string;
  evento?: string;
  fileira?: string;
  numero?: number;
  comprador?: string;
}

/** Enquanto o mesmo QR continuar na frente da câmera, ele não é conferido de novo. */
const ESPERA_DO_MESMO_CODIGO = 2000;

@Component({
  imports: [Casa],
  selector: 'app-entrada',
  templateUrl: './entrada.html',
  styleUrl: './entrada.css',
})
export class Entrada {
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly proximoBotao = viewChild<ElementRef<HTMLButtonElement>>('botao');

  protected readonly eventos = signal<Evento[]>([]);
  /** O evento mostrado no mapa: o escolhido, ou o do último ingresso lido. */
  protected readonly eventoId = signal<string | null>(null);

  protected readonly modo = signal<'abrindo' | 'camera' | 'digitar'>('abrindo');
  protected readonly motivo = signal('');
  protected readonly codigo = signal('');
  protected readonly conferindo = signal(false);
  protected readonly resposta = signal<Resposta | null>(null);

  protected readonly titulo = computed(() => {
    const r = this.resposta();
    switch (r?.situacao) {
      case 'liberado':
        return 'Pode entrar';
      case 'repetido': {
        const hora = new Date(r.hora!).toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'America/Sao_Paulo',
        });
        return `Já entrou às ${hora}`;
      }
      case 'desconhecido':
        return 'Ingresso não encontrado';
      default:
        return 'Não foi possível conferir';
    }
  });

  private fluxo?: MediaStream;
  private relogio?: ReturnType<typeof setTimeout>;
  private ultimo = { codigo: '', visto: 0 };
  private encerrado = false;

  constructor() {
    this.carregarEventos();
    afterNextRender(() => this.abrirCamera());
    effect(() => this.proximoBotao()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => {
      this.encerrado = true;
      this.fecharCamera();
    });
  }

  private async carregarEventos() {
    try {
      const resposta = await fetch('/Eventos/Lista');
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      const eventos: Evento[] = await resposta.json();
      this.eventos.set(eventos);
      if (this.eventoId() === null && eventos.length) this.eventoId.set(eventos[0].id);
    } catch (erro) {
      // A conferência continua funcionando sem o mapa.
      console.error(erro);
    }
  }

  private async abrirCamera() {
    if (!('BarcodeDetector' in window)) {
      return this.digitar('Este aparelho não tem o leitor de QR Code do navegador.');
    }
    try {
      if (!(await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        return this.digitar('O leitor deste aparelho não lê QR Code.');
      }
      // Sem HTTPS (ou localhost), o navegador nem oferece a câmera.
      this.fluxo = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      if (this.encerrado) return this.fecharCamera();

      const video = this.video().nativeElement;
      video.srcObject = this.fluxo;
      await video.play();
      this.fluxo.getVideoTracks()[0].addEventListener('ended', () => {
        this.digitar('A câmera foi desligada.');
      });
      this.modo.set('camera');
      this.ler(new BarcodeDetector({ formats: ['qr_code'] }), video);
    } catch (erro) {
      console.error(erro);
      this.digitar('Não foi possível usar a câmera.');
    }
  }

  private async ler(leitor: BarcodeDetector, video: HTMLVideoElement) {
    if (this.encerrado || this.modo() !== 'camera') return;
    try {
      const [lido] = await leitor.detect(video);
      if (lido) {
        const agora = Date.now();
        const repetido =
          lido.rawValue === this.ultimo.codigo && agora - this.ultimo.visto < ESPERA_DO_MESMO_CODIGO;
        this.ultimo = { codigo: lido.rawValue, visto: agora };
        if (!repetido && !this.resposta() && !this.conferindo()) this.conferir(lido.rawValue);
      }
    } catch (erro) {
      // Um quadro pode falhar; o próximo tenta de novo.
      console.error(erro);
    }
    this.relogio = setTimeout(() => this.ler(leitor, video), 200);
  }

  private fecharCamera() {
    clearTimeout(this.relogio);
    this.fluxo?.getTracks().forEach((faixa) => faixa.stop());
  }

  private digitar(motivo: string) {
    this.fecharCamera();
    this.motivo.set(motivo);
    this.modo.set('digitar');
  }

  protected enviar(envio: Event) {
    envio.preventDefault();
    const codigo = this.codigo().trim();
    if (codigo && !this.conferindo()) this.conferir(codigo);
  }

  private async conferir(codigo: string) {
    this.conferindo.set(true);
    try {
      const resposta = await fetch('/Entrada/Conferir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo }),
        signal: AbortSignal.timeout(8000),
      });
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      const lida: Resposta = await resposta.json();
      this.resposta.set(lida);
      if (lida.eventoId) this.eventoId.set(lida.eventoId);
      this.codigo.set('');
    } catch (erro) {
      // Falha de rede não é ingresso falso: a resposta diz isso.
      console.error(erro);
      this.resposta.set({ situacao: 'falha' });
    } finally {
      this.conferindo.set(false);
    }
  }

  protected proximo() {
    // Depois de uma falha, o mesmo ingresso pode ser lido de novo na hora.
    if (this.resposta()?.situacao === 'falha') this.ultimo = { codigo: '', visto: 0 };
    this.resposta.set(null);
  }
}
