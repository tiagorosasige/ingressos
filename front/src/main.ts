import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { Entrada } from './app/entrada';
import { NovoEvento } from './app/evento';

// Cada página do Razor traz a sua marca.
const raiz = document.querySelector('app-entrada')
  ? Entrada
  : document.querySelector('app-evento')
    ? NovoEvento
    : App;

bootstrapApplication(raiz, appConfig).catch((err) => console.error(err));
