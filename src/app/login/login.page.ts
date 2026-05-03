import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {
  loginForm: FormGroup;
  errorMsg = '';
  showPass = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private alertCtrl: AlertController,
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
    });
  }

  async onLogin() {
    const { email, password } = this.loginForm.value;
    try {
      await this.authService.login(email, password);
      this.router.navigate(['/home']);
    } catch (e: any) {
      this.errorMsg = 'Невірний email або пароль';
    }
  }

  async onForgotPassword() {
    const alert = await this.alertCtrl.create({
      header: '🔑 Відновлення паролю',
      message: 'Введи свій email і ми надішлемо посилання для скидання паролю.',
      inputs: [
        {
          name: 'email',
          type: 'email',
          placeholder: 'your@email.com',
          value: this.loginForm.get('email')?.value || '',
        }
      ],
      buttons: [
        { text: 'Скасувати', role: 'cancel' },
        {
          text: 'Надіслати',
          handler: async (data) => {
            if (!data.email) return false;
            try {
              await this.authService.sendPasswordReset(data.email);
              const success = await this.alertCtrl.create({
                header: '✅ Лист надіслано!',
                message: `Перевір пошту: ${data.email}`,
                buttons: ['OK'],
              });
              await success.present();
            } catch {
              this.errorMsg = 'Не вдалось надіслати лист. Перевір email.';
            }
            return true;
          }
        }
      ]
    });
    await alert.present();
  }
}