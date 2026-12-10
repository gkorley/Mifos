/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Injectable, inject } from '@angular/core';
import { SettingsService } from 'app/settings/settings.service';
import { environment } from '../../../environments/environment';

/** localStorage key that SettingsService uses for the active tenant (shared by every tab of this origin). */
export const TENANT_STORAGE_KEY = 'mifosXTenantIdentifier';

/**
 * Knows which tenant is the live one, what to call each tenant, and keeps the page's
 * "non-live tenant" marker in sync, so users can always tell a sandbox session from the live one.
 */
@Injectable({ providedIn: 'root' })
export class TenantContextService {
  private settingsService = inject(SettingsService);

  /** The live tenant: the one configured as FINERACT_PLATFORM_TENANT_IDENTIFIER. */
  get liveTenant(): string {
    return environment.fineractPlatformTenantId || 'default';
  }

  get currentTenant(): string {
    return this.settingsService.tenantIdentifier || this.liveTenant;
  }

  /** True when the session is pointed at any tenant other than the live one (e.g. the sandbox). */
  get isNonLiveTenant(): boolean {
    return this.currentTenant !== this.liveTenant;
  }

  /** Configured tenants other than the current one, i.e. the ones the user can switch to. */
  get otherTenants(): string[] {
    return (this.settingsService.tenantIdentifiers || []).filter((t: string) => t && t !== this.currentTenant);
  }

  /**
   * Display name for a tenant, from FINERACT_PLATFORM_TENANT_LABELS ("default:BIM Live,sandbox:Sandbox (demo data)"),
   * falling back to the capitalised identifier.
   */
  label(tenant: string): string {
    const labels = (environment.fineractPlatformTenantLabels || '')
      .split(',')
      .map((pair: string) => pair.split(':'))
      .filter((parts: string[]) => parts.length === 2);
    const match = labels.find(([id]: string[]) => id.trim() === tenant);
    if (match) {
      return match[1].trim();
    }
    return tenant ? tenant.charAt(0).toUpperCase() + tenant.slice(1) : '';
  }

  /** Marks <body> so global styles can recolour the shell while a non-live tenant is active. */
  applyBodyMarker(): void {
    document.body.classList.toggle('non-live-tenant', this.isNonLiveTenant);
  }

  /**
   * Calls back when another tab of this app changes the active tenant. The tenant is shared through localStorage,
   * so without this an open tab would silently start sending its requests to the other tenant.
   */
  onTenantChangedInAnotherTab(callback: (newTenant: string) => void): () => void {
    const listener = (event: StorageEvent) => {
      if (event.key === TENANT_STORAGE_KEY && event.newValue && event.newValue !== event.oldValue) {
        callback(event.newValue);
      }
    };
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  }
}
