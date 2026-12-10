/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Injectable, inject } from '@angular/core';
import { LocationStrategy } from '@angular/common';
import { Params, Router } from '@angular/router';

/**
 * Opens an app route in a new browser tab that stays signed in.
 *
 * Without "remember me" the login lives in sessionStorage, which a browser copies only into a tab the page opens
 * itself with an opener. Tabs from `<a target="_blank">`, Ctrl+click or middle-click get an empty sessionStorage
 * and land on the login page, so every "open in new tab" action must go through window.open without `noopener`.
 */
@Injectable({
  providedIn: 'root'
})
export class NewTab {
  private router = inject(Router);
  private locationStrategy = inject(LocationStrategy);

  open(commands: any[], queryParams?: Params): void {
    const url = this.router.serializeUrl(this.router.createUrlTree(commands, { queryParams }));
    window.open(this.locationStrategy.prepareExternalUrl(url), '_blank');
  }

  /** True for the gestures people use to ask for a new tab: Ctrl/Cmd/Shift+click and middle-click. */
  isNewTabGesture(event: MouseEvent): boolean {
    return event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey;
  }
}
