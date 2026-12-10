/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Component, Input } from '@angular/core';

/**
 * "BI Microfinance" loading animation.
 *
 * The styles live in the inline <style> block of src/index.html, not in a stylesheet:
 * the same animation is shown before Angular bootstraps, when styles.css may not have
 * loaded yet (production builds load it non-blocking).
 */
@Component({
  selector: 'mifosx-bim-loader',
  template: `
    <div class="bim-loader" [class.bim-loader--inline]="inline" role="status" aria-label="Loading">
      <div class="bim-loader__word" aria-hidden="true">
        @for (char of bi; track $index) {
          <span class="bim-loader__char bim-loader__bi" [style.--i]="$index">{{ char }}</span>
        }
        <span class="bim-loader__gap"></span>
        @for (char of microfinance; track $index) {
          <span class="bim-loader__char bim-loader__mf" [style.--i]="$index + bi.length">{{ char }}</span>
        }
      </div>
      <div class="bim-loader__track"></div>
    </div>
  `
})
export class BimLoaderComponent {
  /** Render inside page content (300px tall) instead of covering the viewport. */
  @Input() inline = false;

  readonly bi = [...'BI'];
  readonly microfinance = [...'Microfinance'];
}
