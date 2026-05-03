import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TaskService, Task } from '../services/task.service';
import { ToastController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Network } from '@capacitor/network';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

@Component({
  selector: 'app-task-details',
  templateUrl: './task-details.page.html',
  styleUrls: ['./task-details.page.scss'],
  standalone: false,
})
export class TaskDetailsPage implements OnInit {
  form: FormGroup;
  taskId: string | null = null;
  isEdit = false;

  photoBase64: string | null = null;
  existingTask: Task | null = null;

  isListeningTitle = false;
  isListeningDesc = false;
  private stopTimer: any = null;

  constructor(
    private fb: FormBuilder,
    private taskService: TaskService,
    private router: Router,
    private route: ActivatedRoute,
    private toastCtrl: ToastController
  ) {
    this.form = this.fb.group({
      title: ['', Validators.required],
      description: [''],
      dueDate: [''],
    });
  }

  async ngOnInit() {
    this.photoBase64 = null;
    this.existingTask = null;
    this.isEdit = false;
    this.taskId = null;
    this.isListeningTitle = false;
    this.isListeningDesc = false;
    this.form.reset({ title: '', description: '', dueDate: '' });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.taskId = id;
      this.isEdit = true;
      const tasks = await firstValueFrom(this.taskService.getTasks());
      const task = tasks.find(t => t.id === this.taskId);
      if (task) {
        this.existingTask = task;
        this.form.setValue({
          title: task.title,
          description: task.description || '',
          dueDate: task.dueDate || '',
        });
      }
    }
  }

  // ── Завдання 10: Голосове введення ──────────────────────────────

  async toggleVoiceTitle() {
    if (this.isListeningTitle) {
      await this.stopVoice('title');
    } else {
      if (this.isListeningDesc) {
        await this.stopVoice('desc');
      }
      await this.startVoice('title');
    }
  }

  async toggleVoiceDesc() {
    if (this.isListeningDesc) {
      await this.stopVoice('desc');
    } else {
      if (this.isListeningTitle) {
        await this.stopVoice('title');
      }
      await this.startVoice('description');
    }
  }

  private async startVoice(field: 'title' | 'description') {
    try {
      const permission = await SpeechRecognition.requestPermissions();
      if (permission.speechRecognition !== 'granted') {
        await this.showToast('Немає дозволу на мікрофон', 'warning');
        return;
      }

      if (field === 'title') {
        this.isListeningTitle = true;
      } else {
        this.isListeningDesc = true;
      }

      await Haptics.impact({ style: ImpactStyle.Light });
      await SpeechRecognition.removeAllListeners();

      await SpeechRecognition.start({
        language: 'uk-UA',
        maxResults: 5,
        prompt: 'Говори...',
        partialResults: true,
        popup: false,
      });

      SpeechRecognition.addListener('partialResults', (data: any) => {
        if (data.matches && data.matches.length > 0) {
          const longest = data.matches.reduce((a: string, b: string) =>
            a.length >= b.length ? a : b
          );
          this.form.patchValue({ [field]: longest });
        }
      });

      SpeechRecognition.addListener('listeningState', async (state: any) => {
        if (state.status === 'stopped') {
          this.isListeningTitle = false;
          this.isListeningDesc = false;
          await SpeechRecognition.removeAllListeners();
          await Haptics.impact({ style: ImpactStyle.Medium });
          await this.showToast('✅ Текст розпізнано!', 'success');
        }
      });

      // Автозупинка через 30 секунд
      this.stopTimer = setTimeout(async () => {
        if (this.isListeningTitle || this.isListeningDesc) {
          await this.stopVoice(field === 'title' ? 'title' : 'desc');
        }
      }, 30000);

    } catch (e) {
      this.isListeningTitle = false;
      this.isListeningDesc = false;
      await this.showToast('Голосове введення недоступне на цьому пристрої', 'danger');
    }
  }

  private async stopVoice(field: 'title' | 'desc') {
    if (field === 'title') {
      this.isListeningTitle = false;
    } else {
      this.isListeningDesc = false;
    }

    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    try {
      await SpeechRecognition.stop();
    } catch (e) {
    } finally {
      await SpeechRecognition.removeAllListeners();
      await Haptics.impact({ style: ImpactStyle.Medium });
    }
  }

  // ── Завдання 2: Камера ───────────────────────────────────────────

  async takePhoto() {
    try {
      const image = await Camera.getPhoto({
        quality: 50,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Camera,
      });
      this.photoBase64 = image.base64String || null;
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch (e) {}
  }

  async pickFromGallery() {
    try {
      const image = await Camera.getPhoto({
        quality: 50,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Photos,
      });
      this.photoBase64 = image.base64String || null;
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch (e) {}
  }

  removePhoto() {
    this.photoBase64 = null;
    if (this.existingTask) {
      this.existingTask = { ...this.existingTask, photoBase64: undefined };
    }
  }

  get displayPhotoSrc(): string | null {
    if (this.photoBase64) {
      return `data:image/jpeg;base64,${this.photoBase64}`;
    }
    if (this.existingTask?.photoBase64) {
      return `data:image/jpeg;base64,${this.existingTask.photoBase64}`;
    }
    return null;
  }

  // ── Завдання 8: Збереження з перевіркою мережі ──────────────────

  async save() {
    await this.showToast('Натиснуто збереження...', 'medium');

    if (this.form.invalid) {
      await this.showToast('Форма невалідна: ' + JSON.stringify(this.form.value), 'warning');
      return;
    }

    let networkConnected = true;
    try {
      const network = await Network.getStatus();
      networkConnected = network.connected;
      await this.showToast('Мережа: ' + JSON.stringify(network), 'medium');
    } catch (e: any) {
      await this.showToast('Помилка мережі: ' + e.message, 'warning');
    }

    if (!networkConnected) {
      await this.showToast('⚠️ Немає інтернету.', 'danger');
      return;
    }

    const { title, description, dueDate } = this.form.value;
    await Haptics.impact({ style: ImpactStyle.Medium });

    try {
      await this.showToast('Зберігаємо...', 'medium');

      if (this.isEdit && this.taskId) {
        await this.taskService.updateTask(
          { ...this.existingTask!, title, description, dueDate: dueDate || undefined },
          this.photoBase64 || undefined
        );
        await this.showToast('Завдання оновлено!', 'success');
      } else {
        await this.taskService.addTask(
          title,
          description,
          dueDate || undefined,
          this.photoBase64 || undefined
        );
        await this.showToast('Завдання додано!', 'success');
      }

      this.router.navigate(['/home']);

    } catch (e: any) {
      console.error('save error:', e);
      await this.showToast('Помилка: ' + e.message, 'danger');
    }
  }

  async showToast(message: string, color: string = 'success') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      position: 'top',
      color,
      buttons: [{ text: '✕', role: 'cancel' }]
    });
    toast.present();
  }

  goBack() {
    this.router.navigate(['/home']);
  }
}