/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Component, OnInit, inject } from '@angular/core';
import {
  UntypedFormGroup,
  UntypedFormBuilder,
  UntypedFormControl,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCheckbox } from '@angular/material/checkbox';

import { UsersService } from 'app/users/users.service';
import { PasswordsUtility } from 'app/core/utils/passwords-utility';
import { confirmPasswordValidator } from 'app/login/reset-password/confirm-password.validator';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

@Component({
  selector: 'mifosx-create-self-service-user-from-client',
  templateUrl: './create-self-service-user.component.html',
  styleUrls: ['./create-self-service-user.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    ReactiveFormsModule,
    MatCheckbox
  ]
})
export class CreateSelfServiceUserFromClientComponent implements OnInit {
  private formBuilder = inject(UntypedFormBuilder);
  private usersService = inject(UsersService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private passwordsUtility = inject(PasswordsUtility);

  userForm: UntypedFormGroup;
  officesData: any[] = [];
  rolesData: any[] = [];
  staffData: any[] = [];
  clientId: string;

  constructor() {
    this.clientId = this.route.parent.snapshot.params['clientId'];
    this.route.data.subscribe((data: { clientActionData: any }) => {
      if (data.clientActionData) {
        this.officesData = data.clientActionData.allowedOffices || [];
        this.rolesData = data.clientActionData.availableRoles || [];
      }
    });
  }

  ngOnInit() {
    this.createUserForm();
    this.setStaffData();
    this.setConditionalControls();
  }

  createUserForm() {
    this.userForm = this.formBuilder.group(
      {
        username: [
          '',
          Validators.required
        ],
        email: [
          '',
          [
            Validators.required,
            Validators.email
          ]
        ],
        firstname: [
          '',
          [
            Validators.required,
            Validators.pattern('(^[A-z]).*')
          ]
        ],
        lastname: [
          '',
          [
            Validators.required,
            Validators.pattern('(^[A-z]).*')
          ]
        ],
        sendPasswordToEmail: [true],
        passwordNeverExpires: [false],
        officeId: [
          '',
          Validators.required
        ],
        staffId: [''],
        roles: [
          '',
          Validators.required
        ]
      },
      { validator: confirmPasswordValidator }
    );
  }

  setStaffData() {
    this.userForm.get('officeId').valueChanges.subscribe((officeId: string) => {
      this.staffData = [];
      this.usersService.getStaff(officeId).subscribe((staff: any) => {
        this.staffData = staff;
      });
    });
  }

  setConditionalControls() {
    this.userForm.get('sendPasswordToEmail').valueChanges.subscribe((sendPasswordToEmail: boolean) => {
      if (sendPasswordToEmail) {
        this.userForm.removeControl('password');
        this.userForm.removeControl('repeatPassword');
        this.userForm.get('email').setValidators([
          Validators.required,
          Validators.email
        ]);
      } else {
        this.userForm.addControl('password', new UntypedFormControl('', this.passwordsUtility.getPasswordValidators()));
        this.userForm.addControl(
          'repeatPassword',
          new UntypedFormControl('', [
            Validators.required,
            this.passwordsUtility.confirmPassword('password')
          ])
        );
        this.userForm.get('email').setValidators([Validators.email]);
      }
      this.userForm.get('email').updateValueAndValidity();
    });
  }

  cancel() {
    this.router.navigate(['../../'], { relativeTo: this.route });
  }

  submit() {
    const user = {
      ...this.userForm.value,
      isSelfServiceUser: true,
      clients: [Number(this.clientId)]
    };
    if (!user.staffId) {
      delete user.staffId;
    }
    delete user.repeatPassword;
    this.usersService.createUser(user).subscribe(() => {
      this.router.navigate(['../../'], { relativeTo: this.route });
    });
  }
}
