import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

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
    });
  }

  async onSignUp() {
    const { password, confirmPassword } = this.signUpForm.value;
    if (password !== confirmPassword) {
      this.errorMsg = 'Паролі не співпадають';
      return;
    }
    const { email, username, phone, birthDate } = this.signUpForm.value;
    try {
      await this.authService.register(email, password, { username, phone, birthDate });
      this.router.navigate(['/home']);
    } catch (e: any) {
      this.errorMsg = e.message;
    }
  }
}