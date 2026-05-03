import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

function passwordMatchValidator(form: AbstractControl): ValidationErrors | null {
  const password = form.get('password')?.value;
  const confirmPassword = form.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-sign-up',
  templateUrl: './sign-up.page.html',
  styleUrls: ['./sign-up.page.scss'],
  standalone: false,
})
export class SignUpPage {
  signUpForm: FormGroup;
  errorMsg = '';
  showPass = false;
  showPass2 = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.signUpForm = this.fb.group({
      username: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
      phone: [''],
      birthDate: [''],
    }, { validators: passwordMatchValidator });
  }

  get passwordMismatch(): boolean {
    return this.signUpForm.hasError('passwordMismatch') &&
      !!this.signUpForm.get('confirmPassword')?.dirty;
  }

  async onSignUp() {
    if (this.signUpForm.invalid) return;
    const { email, password, username, phone, birthDate } = this.signUpForm.value;
    try {
      await this.authService.register(email, password, { username, phone, birthDate });
      this.router.navigate(['/home']);
    } catch (e: any) {
      this.errorMsg = e.message;
    }
  }
}