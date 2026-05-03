import { Component, OnInit } from '@angular/core';
import { TaskService, Task } from '../services/task.service';
import { AuthService } from '../services/auth.service';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { ActionSheet, ActionSheetButtonStyle } from '@capacitor/action-sheet';
import { Network } from '@capacitor/network';
import { BiometricAuth, BiometryError, BiometryErrorType } from '@aparajita/capacitor-biometric-auth';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {
  tasks: Task[] = [];
  isOnline = true;
  biometricChecked = false;

  constructor(
    private taskService: TaskService,
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController,
  ) {}

  async ngOnInit() {
    await this.checkNetwork();
    await this.checkBiometric();
    if (this.isOnline && this.biometricChecked) {
      this.subscribeToTasks();
    }
  }

  async checkNetwork() {
    const status = await Network.getStatus();
    this.isOnline = status.connected && status.connectionType !== 'none';

    Network.addListener('networkStatusChange', async (status) => {
      this.isOnline = status.connected && status.connectionType !== 'none';
      if (!this.isOnline) {
        await this.showToast('⚠️ З\'єднання втрачено!', 'danger', 4000);
      } else {
        await this.showToast('✅ З\'єднання відновлено!', 'success');
        this.subscribeToTasks();
      }
    });

    if (!this.isOnline) {
      await this.showToast('⚠️ Немає підключення до інтернету.', 'danger', 5000);
    }
  }

  async checkBiometric() {
    try {
      const result = await BiometricAuth.checkBiometry();
      if (!result.isAvailable) {
        this.biometricChecked = true;
        return;
      }
      await BiometricAuth.authenticate({
        reason: 'Підтвердь особу для входу в ToDo List',
        cancelTitle: 'Скасувати',
        allowDeviceCredential: true,
        iosFallbackTitle: 'Використати пароль',
      });
      this.biometricChecked = true;
    } catch (error) {
      const biometryError = error as BiometryError;
      if (
        biometryError.code === BiometryErrorType.userCancel ||
        biometryError.code === BiometryErrorType.systemCancel
      ) {
        await this.authService.logout();
        this.router.navigate(['/login']);
      } else {
        await this.showToast('Біометрична автентифікація не вдалась', 'danger');
        await this.authService.logout();
        this.router.navigate(['/login']);
      }
    }
  }

  subscribeToTasks() {
    this.taskService.getTasks().subscribe(tasks => {
      this.tasks = tasks;
    });
  }

  goToAdd() { this.router.navigate(['/task-details']); }
  goToEdit(task: Task) { this.router.navigate(['/task-details', task.id]); }

  async toggle(task: Task) {
    await this.taskService.toggleComplete(task.id!, task.completed);
    const completing = !task.completed;
    if (completing) {
      await Haptics.notification({ type: NotificationType.Success });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
    const msg = completing ? '✅ Завдання виконано!' : '↩️ Позначено як невиконане';
    await this.showToast(msg, completing ? 'success' : 'warning');
  }

  async delete(task: Task) {
    const result = await ActionSheet.showActions({
      title: `Видалити "${task.title}"?`,
      message: 'Цю дію неможливо скасувати',
      options: [
        { title: '🗑️ Видалити', style: ActionSheetButtonStyle.Destructive },
        { title: 'Скасувати', style: ActionSheetButtonStyle.Cancel },
      ],
    });
    if (result.index === 0) {
      await Haptics.notification({ type: NotificationType.Warning });
      await this.taskService.deleteTask(task.id!);
      await this.showToast('🗑️ Завдання видалено', 'danger');
    }
  }

  async logout() {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }

  async showToast(message: string, color: string = 'success', duration: number = 2000) {
    const toast = await this.toastCtrl.create({
      message, duration, position: 'top', color,
      buttons: [{ text: '✕', role: 'cancel' }]
    });
    toast.present();
  }
}