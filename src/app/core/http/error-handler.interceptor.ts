/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Angular Imports */
import { Injectable, inject } from '@angular/core';
import { HttpEvent, HttpInterceptor, HttpHandler, HttpRequest, HttpErrorResponse } from '@angular/common/http';

/** rxjs Imports */
import { EMPTY, Observable } from 'rxjs';
import { catchError } from 'rxjs/operators';

/** Environment Configuration */
import { environment } from '../../../environments/environment';

/** Custom Services */
import { Logger } from '../logger/logger.service';
import { AlertService } from '../alert/alert.service';
import { TranslateService } from '@ngx-translate/core'; // Added import for TranslateService

/** Initialize Logger */
const log = new Logger('ErrorHandlerInterceptor');

/**
 * Http Request interceptor to add a default error handler to requests.
 */
@Injectable()
export class ErrorHandlerInterceptor implements HttpInterceptor {
  private alertService = inject(AlertService);
  private translate = inject(TranslateService);

  /**
   * Intercepts a Http request and adds a default error handler.
   */
  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(request).pipe(catchError((error) => this.handleError(error, request)));
  }

  /**
   * Error handler.
   */
  private handleError(response: HttpErrorResponse, request: HttpRequest<any>): Observable<HttpEvent<any>> {
    const status = response.status;

    // When responseType is 'arraybuffer' the error body arrives as an ArrayBuffer — decode it first.
    let errorBody = response.error;
    if (errorBody instanceof ArrayBuffer) {
      try {
        errorBody = JSON.parse(new TextDecoder().decode(errorBody));
      } catch {
        errorBody = {};
      }
    }

    let errorMessage = errorBody?.developerMessage || response.message;
    if (errorBody?.errors) {
      if (errorBody.errors[0]) {
        errorMessage = errorBody.errors[0].defaultUserMessage || errorBody.errors[0].developerMessage;
      }
    }

    const isClientImageError =
      (status === 404 || status === 403) && request.url.includes('/clients/') && request.url.includes('/images');

    if (!environment.production && !isClientImageError) {
      log.error(`Request Error: ${errorMessage}`);
    }

    if (isClientImageError) {
      return EMPTY;
    }

    // Fineract returns 403 with a credentials body (shouldRenewPassword: true) for the
    // /authentication endpoint — let the AuthenticationService catchError handle it.
    const isAuthEndpoint = request.url.includes('/authentication');
    if (isAuthEndpoint && (status === 401 || status === 403)) {
      throw response;
    }

    if (status === 401 || (environment.oauth.enabled && status === 400)) {
      this.alertService.alert({ type: 'Authentication Error', message: 'Invalid User Details. Please try again!' });
    } else if (status === 403 && errorMessage === 'The provided one time token is invalid') {
      this.alertService.alert({ type: 'Invalid Token', message: 'Invalid Token. Please try again!' });
    } else if (status === 400) {
      this.alertService.alert({
        type: 'Bad Request',
        message: errorMessage || 'Invalid parameters were passed in the request!'
      });
    } else if (status === 403) {
      this.alertService.alert({
        type: 'Unauthorized Request',
        message: errorMessage || 'You are not authorized for this request!'
      });
    } else if (status === 404) {
      this.alertService.alert({
        type: this.translate.instant('error.resource.not.found'),
        message: errorMessage || 'Resource does not exist!'
      });
    } else if (status === 413) {
      this.alertService.alert({
        type: 'File Too Large',
        message: 'The file you are trying to upload is too large. Please use a smaller file (max 20MB) and try again.'
      });
    } else if (status === 500) {
      this.alertService.alert({
        type: 'Internal Server Error',
        message: 'Internal Server Error. Please try again later.'
      });
    } else if (status === 501) {
      this.alertService.alert({
        type: this.translate.instant('error.resource.notImplemented.type'),
        message: this.translate.instant('error.resource.notImplemented.message')
      });
    } else {
      this.alertService.alert({ type: 'Unknown Error', message: 'Unknown Error. Please try again later.' });
    }

    throw response;
  }
}
