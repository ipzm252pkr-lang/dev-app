import { Component, OnInit, AfterViewInit, NgZone } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TaskService, Task, TaskCategory } from '../services/task.service';
import { ToastController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Network } from '@capacitor/network';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Geolocation } from '@capacitor/geolocation';
import { TranslateService } from '@ngx-translate/core';

declare const google: any;

@Component({
  selector: 'app-task-details',
  templateUrl: './task-details.page.html',
  styleUrls: ['./task-details.page.scss'],
  standalone: false,
})
export class TaskDetailsPage implements OnInit, AfterViewInit {
  form: FormGroup;
  taskId: string | null = null;
  isEdit = false;

  photoBase64: string | null = null;
  existingTask: Task | null = null;

  isListeningTitle = false;
  isListeningDesc = false;
  private stopTimer: any = null;

  latitude: number | null = null;
  longitude: number | null = null;
  loadingLocation = false;

  private miniMap: any = null;
  private miniMarker: any = null;

  categories: { value: TaskCategory; labelKey: string; icon: string }[] = [
    { value: 'study', labelKey: 'CAT_STUDY', icon: '📚' },
    { value: 'work',  labelKey: 'CAT_WORK',  icon: '💼' },
    { value: 'home',  labelKey: 'CAT_HOME',  icon: '🏠' },
    { value: 'other', labelKey: 'CAT_OTHER', icon: '📌' },
  ];

  constructor(
    private fb: FormBuilder,
    private taskService: TaskService,
    private router: Router,
    private route: ActivatedRoute,
    private toastCtrl: ToastController,
    private translate: TranslateService,
    private ngZone: NgZone,
  ) {
    this.form = this.fb.group({
      title:       ['', Validators.required],
      description: [''],
      dueDate:     [''],
      category:    ['other'],
    });
  }

  async ngOnInit() {
    this.photoBase64      = null;
    this.existingTask     = null;
    this.isEdit           = false;
    this.taskId           = null;
    this.latitude         = null;
    this.longitude        = null;
    this.isListeningTitle = false;
    this.isListeningDesc  = false;
    this.miniMap          = null;
    this.miniMarker       = null;
    this.form.reset({ title: '', description: '', dueDate: '', category: 'other' });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.taskId = id;
      this.isEdit = true;
      const tasks = await firstValueFrom(this.taskService.getTasks());
      const task = tasks.find(t => t.id === this.taskId);
      if (task) {
        this.existingTask = task;
        this.latitude     = task.latitude  ?? null;
        this.longitude    = task.longitude ?? null;
        this.form.setValue({
          title:       task.title,
          description: task.description || '',
          dueDate:     task.dueDate     || '',
          category:    task.category    || 'other',
        });
      }
    }
  }

  async ngAfterViewInit() {
    setTimeout(() => this.loadMiniMap(), 300);
  }

  private loadMiniMap(): Promise<void> {
    return new Promise((resolve) => {
      const init = () => {
        const mapEl = document.getElementById('mini-map');
        if (!mapEl) {
          setTimeout(() => { this.initMiniMap(); resolve(); }, 300);
        } else {
          this.initMiniMap();
          resolve();
        }
      };

      if (typeof google !== 'undefined' && google.maps) {
        init();
        return;
      }

      const existing = document.querySelector('script[src*="maps.googleapis.com"]');
      if (existing) {
        if ((existing as any).dataset['loaded']) {
          init();
        } else {
          existing.addEventListener('load', init);
        }
        return;
      }

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?libraries=geometry`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        (script as any).dataset['loaded'] = 'true';
        init();
      };
      document.head.appendChild(script);
    });
  }

  private initMiniMap() {
    const mapEl = document.getElementById('mini-map');
    if (!mapEl) return;

    const center = (this.latitude && this.longitude)
      ? { lat: this.latitude, lng: this.longitude }
      : { lat: 50.2547, lng: 28.6587 };

    this.miniMap = new google.maps.Map(mapEl, {
      center,
      zoom: 13,
      mapTypeId: 'roadmap',
      disableDefaultUI: true,
      zoomControl: true,
      styles: [
        { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] }
      ],
    });

    if (this.latitude && this.longitude) {
      this.placeMarker({ lat: this.latitude, lng: this.longitude });
    }

    this.miniMap.addListener('click', (event: any) => {
      this.ngZone.run(() => {
        const lat = event.latLng.lat();
        const lng = event.latLng.lng();
        this.placeMarker({ lat, lng });
        this.latitude  = lat;
        this.longitude = lng;
        this.showToast('📍 Локацію вибрано!', 'success', 1500);
      });
    });
  }

  private placeMarker(position: { lat: number; lng: number }) {
    if (this.miniMarker) {
      this.miniMarker.setMap(null);
    }

    this.miniMarker = new google.maps.Marker({
      position,
      map:       this.miniMap,
      draggable: true, 
      animation: google.maps.Animation.DROP,
      icon: {
        path:         google.maps.SymbolPath.CIRCLE,
        scale:        10,
        fillColor:    '#667eea',
        fillOpacity:  1,
        strokeColor:  'white',
        strokeWeight: 3,
      },
    });

    this.miniMarker.addListener('dragend', (event: any) => {
      this.ngZone.run(() => {
        this.latitude  = event.latLng.lat();
        this.longitude = event.latLng.lng();
        this.showToast('📍 Локацію оновлено!', 'success', 1500);
      });
    });

    this.miniMap.panTo(position);
  }

  async getLocation() {
    this.loadingLocation = true;
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000,
      });
      this.latitude  = pos.coords.latitude;
      this.longitude = pos.coords.longitude;

      if (this.miniMap) {
        this.placeMarker({ lat: this.latitude, lng: this.longitude });
        this.miniMap.setZoom(15);
      }

      const msg = await this.translate.get('LOCATION_ADDED').toPromise();
      await this.showToast('📍 ' + msg, 'success');
    } catch (e: any) {
      console.error('Geolocation error:', e);
      await this.showToast(
        'Відкрий: Налаштування → Програми → ' +
        'твій додаток → Дозволи → Місцезнаходження → Дозволити',
        'warning',
        6000
      );
    } finally {
      this.loadingLocation = false;
    }
  }

  removeLocation() {
    this.latitude  = null;
    this.longitude = null;
    if (this.miniMarker) {
      this.miniMarker.setMap(null);
      this.miniMarker = null;
    }
  }

  async toggleVoiceTitle() {
    if (this.isListeningTitle) {
      await this.stopVoice('title');
    } else {
      if (this.isListeningDesc) { await this.stopVoice('desc'); }
      await this.startVoice('title');
    }
  }

  async toggleVoiceDesc() {
    if (this.isListeningDesc) {
      await this.stopVoice('desc');
    } else {
      if (this.isListeningTitle) { await this.stopVoice('title'); }
      await this.startVoice('description');
    }
  }

  private async startVoice(field: 'title' | 'description') {
    try {
      const permission = await SpeechRecognition.requestPermissions();
      if (permission.speechRecognition !== 'granted') {
        const msg = await this.translate.get('VOICE_NO_PERMISSION').toPromise();
        await this.showToast(msg, 'warning');
        return;
      }
      if (field === 'title') { this.isListeningTitle = true; }
      else                   { this.isListeningDesc  = true; }

      await Haptics.impact({ style: ImpactStyle.Light });
      await SpeechRecognition.removeAllListeners();

      await SpeechRecognition.start({
        language: this.translate.currentLang === 'en' ? 'en-US' : 'uk-UA',
        maxResults: 5,
        partialResults: true,
        popup: false,
      });

      SpeechRecognition.addListener('partialResults', (data: any) => {
        if (data.matches && data.matches.length > 0) {
          const longest = data.matches.reduce(
            (a: string, b: string) => a.length >= b.length ? a : b
          );
          this.form.patchValue({ [field]: longest });
        }
      });

      SpeechRecognition.addListener('listeningState', async (state: any) => {
        if (state.status === 'stopped') {
          this.isListeningTitle = false;
          this.isListeningDesc  = false;
          await SpeechRecognition.removeAllListeners();
          await Haptics.impact({ style: ImpactStyle.Medium });
          const msg = await this.translate.get('VOICE_SUCCESS').toPromise();
          await this.showToast('✅ ' + msg, 'success');
        }
      });

      this.stopTimer = setTimeout(async () => {
        if (this.isListeningTitle || this.isListeningDesc) {
          await this.stopVoice(field === 'title' ? 'title' : 'desc');
        }
      }, 30000);

    } catch (e) {
      this.isListeningTitle = false;
      this.isListeningDesc  = false;
      const msg = await this.translate.get('VOICE_UNAVAILABLE').toPromise();
      await this.showToast(msg, 'danger');
    }
  }

  private async stopVoice(field: 'title' | 'desc') {
    if (field === 'title') { this.isListeningTitle = false; }
    else                   { this.isListeningDesc  = false; }
    if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
    try { await SpeechRecognition.stop(); } catch (e) {}
    finally {
      await SpeechRecognition.removeAllListeners();
      await Haptics.impact({ style: ImpactStyle.Medium });
    }
  }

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
    if (this.photoBase64) return `data:image/jpeg;base64,${this.photoBase64}`;
    if (this.existingTask?.photoBase64) return `data:image/jpeg;base64,${this.existingTask.photoBase64}`;
    return null;
  }

  async save() {
    if (this.form.invalid) return;

    let networkConnected = true;
    try {
      const network = await Network.getStatus();
      networkConnected = network.connected;
    } catch (e) {}

    if (!networkConnected) {
      const msg = await this.translate.get('OFFLINE').toPromise();
      await this.showToast('⚠️ ' + msg, 'danger');
      return;
    }

    const { title, description, dueDate, category } = this.form.value;
    await Haptics.impact({ style: ImpactStyle.Medium });

    try {
      if (this.isEdit && this.taskId) {
        await this.taskService.updateTask(
          {
            ...this.existingTask!,
            title,
            description,
            dueDate:   dueDate    || undefined,
            category,
            latitude:  this.latitude  ?? undefined,
            longitude: this.longitude ?? undefined,
          },
          this.photoBase64 || undefined
        );
      } else {
        await this.taskService.addTask(
          title,
          description,
          dueDate    || undefined,
          this.photoBase64 || undefined,
          category,
          this.latitude  ?? undefined,
          this.longitude ?? undefined,
        );
      }
      this.router.navigate(['/home']);
    } catch (e: any) {
      await this.showToast('Помилка: ' + e.message, 'danger');
    }
  }

  async showToast(message: string, color: string = 'success', duration: number = 3000) {
    const toast = await this.toastCtrl.create({
      message, duration, position: 'top', color,
      buttons: [{ text: '✕', role: 'cancel' }]
    });
    toast.present();
  }

  goBack() { this.router.navigate(['/home']); }
}