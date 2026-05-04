import { Component, OnInit } from '@angular/core';
import { TaskService, Task } from '../services/task.service';
import { AuthService } from '../services/auth.service';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { ActionSheet, ActionSheetButtonStyle } from '@capacitor/action-sheet';
import { Network } from '@capacitor/network';
import { BiometricAuth, BiometryError, BiometryErrorType } from '@aparajita/capacitor-biometric-auth';
import { TranslateService } from '@ngx-translate/core';
import { Storage } from '@ionic/storage-angular';
import OneSignal from 'onesignal-cordova-plugin';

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
    public translate: TranslateService,
    private storage: Storage,
  ) {}

  async ngOnInit() {
    await this.checkNetwork();
    await this.checkBiometric();
    if (this.isOnline && this.biometricChecked) {
      this.subscribeToTasks();
    }
    // OneSignal перенесено в ionViewDidEnter щоб не конфліктувати з іншими діалогами
  }

  ionViewDidEnter() {
    // Запускаємо OneSignal із затримкою щоб не перекривати біометрію та геолокацію
    setTimeout(() => {
      this.initOneSignal();
    }, 2000);
  }

  initOneSignal() {
    try {
      OneSignal.initialize('YOUR_ONESIGNAL_APP_ID');
      OneSignal.Notifications.requestPermission(true).then((accepted) => {
        console.log('OneSignal permission:', accepted);
      });
    } catch (e) {
      console.warn('OneSignal init skipped (web/dev)', e);
    }
  }

  async toggleLang() {
    const current = this.translate.currentLang;
    const next = current === 'uk' ? 'en' : 'uk';
    this.translate.use(next);
    await this.storage.set('appLang', next);
  }

  get currentLang(): string {
    return this.translate.currentLang || 'uk';
  }

  async checkNetwork() {
    const status = await Network.getStatus();
    this.isOnline = status.connected && status.connectionType !== 'none';

    Network.addListener('networkStatusChange', async (status) => {
      this.isOnline = status.connected && status.connectionType !== 'none';
      if (!this.isOnline) {
        const msg = await this.translate.get('CONNECTION_LOST').toPromise();
        await this.showToast('⚠️ ' + msg, 'danger', 4000);
      } else {
        const msg = await this.translate.get('CONNECTION_RESTORED').toPromise();
        await this.showToast('✅ ' + msg, 'success');
        this.subscribeToTasks();
      }
    });

    if (!this.isOnline) {
      const msg = await this.translate.get('OFFLINE').toPromise();
      await this.showToast('⚠️ ' + msg, 'danger', 5000);
    }
  }

  async checkBiometric() {
    try {
      const result = await BiometricAuth.checkBiometry();
      if (!result.isAvailable) {
        this.biometricChecked = true;
        return;
      }
      const reason      = await this.translate.get('BIOMETRIC_REASON').toPromise();
      const cancelTitle = await this.translate.get('BIOMETRIC_CANCEL').toPromise();
      const iosFallback = await this.translate.get('BIOMETRIC_FALLBACK').toPromise();
      await BiometricAuth.authenticate({
        reason,
        cancelTitle,
        allowDeviceCredential: true,
        iosFallbackTitle: iosFallback,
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
        const msg = await this.translate.get('BIOMETRIC_FAILED').toPromise();
        await this.showToast(msg, 'danger');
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

  goToAdd()            { this.router.navigate(['/task-details']); }
  goToEdit(task: Task) { this.router.navigate(['/task-details', task.id]); }
  goToMap()            { this.router.navigate(['/map']); }

  async toggle(task: Task) {
    await this.taskService.toggleComplete(task.id!, task.completed);
    const completing = !task.completed;
    if (completing) {
      await Haptics.notification({ type: NotificationType.Success });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
    const key = completing ? 'TASK_DONE' : 'TASK_UNDONE';
    const msg = await this.translate.get(key).toPromise();
    await this.showToast(
      completing ? '✅ ' + msg : '↩️ ' + msg,
      completing ? 'success' : 'warning'
    );
  }

  async delete(task: Task) {
    const [title, msg, del, cancel] = await Promise.all([
      this.translate.get('DELETE_CONFIRM_TITLE', { title: task.title }).toPromise(),
      this.translate.get('DELETE_CONFIRM_MSG').toPromise(),
      this.translate.get('DELETE').toPromise(),
      this.translate.get('CANCEL').toPromise(),
    ]);
    const result = await ActionSheet.showActions({
      title,
      message: msg,
      options: [
        { title: '🗑️ ' + del, style: ActionSheetButtonStyle.Destructive },
        { title: cancel,       style: ActionSheetButtonStyle.Cancel },
      ],
    });
    if (result.index === 0) {
      await Haptics.notification({ type: NotificationType.Warning });
      await this.taskService.deleteTask(task.id!);
      const deleted = await this.translate.get('TASK_DELETED').toPromise();
      await this.showToast('🗑️ ' + deleted, 'danger');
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

  getCategoryIcon(cat?: string): string {
    const icons: Record<string, string> = {
      study: '📚',
      work:  '💼',
      home:  '🏠',
      other: '📌',
    };
    return icons[cat || 'other'] || '📌';
  }
}