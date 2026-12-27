// cifrado.js — cómo se ve en pantalla un mensaje cifrado (un mensaje o por grupos).

import { html } from "../../lib.js";
import { SIMBOLOS } from "./simbolos.js";

/** Un símbolo del alfabeto, en el color del texto que lo rodea. */
export const Simbolo = ({ letra }) => html`<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: SIMBOLOS[letra] }}></svg>`;

/** El mensaje ya separado (ver imagen.js), con o sin la letra bajo cada símbolo. */
export const Cifrado = ({ partes, letras, hay }) => html`
  <div class="output">
    ${!hay && html`<div class="out-empty">El código aparecerá aquí…</div>`}
    ${partes.map((p, i) => p.tipo === "salto" ? html`<div key=${i} style="width:100%;height:4px;"></div>`
      : p.tipo === "espacio" ? html`<span key=${i} class="out-esp">${Array.from({ length: p.n }, () => html`<span>_</span>`)}</span>`
      : html`<span key=${i} class="out-word">${p.letras.map((l) => l.simbolo
          ? html`<span class="out-ch"><${Simbolo} letra=${l.letra}/>${letras && html`<span class="out-ltr">${l.letra}</span>`}</span>`
          : html`<span class="out-plain">${l.ch}</span>`)}</span>`)}
  </div>`;
