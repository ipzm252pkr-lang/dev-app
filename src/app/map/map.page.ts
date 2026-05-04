import { Component, OnInit, OnDestroy, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { TaskService, Task } from '../services/task.service';
import { Geolocation } from '@capacitor/geolocation';
import { Subscription } from 'rxjs';

const CATEGORY_COLORS: Record<string, string> = {
  study: '#667eea',
  work:  '#f093fb',
  home:  '#43e97b',
  other: '#fa709a',
};

const CATEGORY_ICONS: Record<string, string> = {
  study: '📚',
  work:  '💼',
  home:  '🏠',
  other: '📌',
};

const CATEGORY_LABELS: Record<string, string> = {
  study: 'Навчання',
  work:  'Робота',
  home:  'Дім',
  other: 'Інше',
};

declare const google: any;

@Component({
  selector: 'app-map',
  templateUrl: './map.page.html',
  styleUrls: ['./map.page.scss'],
  standalone: false,
})
export class MapPage implements OnInit, OnDestroy {
  private map: any;
  private markers: { marker: any; task: Task }[] = [];
  private activeInfoWindow: any = null;
  private subscription?: Subscription;

  allTasks: Task[] = [];
  myLat: number | null = null;
  myLng: number | null = null;
  showingNearby = false;
  loadingNearby = false;

  constructor(
    private taskService: TaskService,
    private router: Router,
    private ngZone: NgZone,
  ) {}

  async ngOnInit() {
    await this.loadGoogleMaps();
    this.subscription = this.taskService.getTasks().subscribe(tasks => {
      this.ngZone.run(() => {
        this.allTasks = tasks;
        this.renderMarkers(tasks);
      });
    });
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  private loadGoogleMaps(): Promise<void> {
    return new Promise((resolve) => {
      if (typeof google !== 'undefined' && google.maps) {
        this.initMap();
        resolve();
        return;
      }
      const existing = document.querySelector('script[src*="maps.googleapis.com"]');
      if (existing) {
        if ((existing as any).dataset['loaded']) {
          this.initMap();
          resolve();
        } else {
          existing.addEventListener('load', () => { this.initMap(); resolve(); });
        }
        return;
      }
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?libraries=geometry`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        (script as any).dataset['loaded'] = 'true';
        this.initMap();
        resolve();
      };
      document.head.appendChild(script);
    });
  }

  private initMap() {
    const mapEl = document.getElementById('google-map');
    if (!mapEl) return;

    this.map = new google.maps.Map(mapEl, {
      center: { lat: 50.2547, lng: 28.6587 },
      zoom: 12,
      mapTypeId: 'roadmap',
      styles: [
        { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] }
      ],
    });

    this.map.addListener('click', () => {
      this.closeActiveInfoWindow();
    });
  }

  private closeActiveInfoWindow() {
    if (this.activeInfoWindow) {
      this.activeInfoWindow.close();
      this.activeInfoWindow = null;
    }
  }

  private renderMarkers(tasks: Task[]) {
    if (!this.map) return;

    this.markers.forEach(m => m.marker.setMap(null));
    this.markers = [];
    this.closeActiveInfoWindow();

    const tasksWithLocation = tasks.filter(t => t.latitude && t.longitude);

    const coordCount: Record<string, number> = {};

    tasksWithLocation.forEach(task => {
      const color = CATEGORY_COLORS[task.category || 'other'];
      const icon  = CATEGORY_ICONS[task.category  || 'other'];

      const key = `${task.latitude?.toFixed(4)}_${task.longitude?.toFixed(4)}`;
      coordCount[key] = (coordCount[key] || 0) + 1;
      const offsetStep = (coordCount[key] - 1) * 0.0002;

      const lat = task.latitude!  + offsetStep;
      const lng = task.longitude! + offsetStep;

      const svgMarker = {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="48" viewBox="0 0 40 48">
            <ellipse cx="20" cy="46" rx="8" ry="3" fill="rgba(0,0,0,0.2)"/>
            <path d="M20 0C11.16 0 4 7.16 4 16c0 12 16 32 16 32S36 28 36 16C36 7.16 28.84 0 20 0z"
                  fill="${color}" stroke="white" stroke-width="2"/>
            <circle cx="20" cy="16" r="9" fill="white"/>
            <text x="20" y="20" text-anchor="middle" font-size="12">${icon}</text>
          </svg>
        `)}`,
        scaledSize: new google.maps.Size(40, 48),
        anchor:     new google.maps.Point(20, 48),
      };

      const marker = new google.maps.Marker({
        position: { lat, lng },
        map:      this.map,
        title:    task.title,
        icon:     svgMarker,
      });

      const infoWindow = new google.maps.InfoWindow({
        content:  this.buildInfoWindowContent(task, color),
        maxWidth: 280,
      });

      marker.addListener('click', () => {
        this.ngZone.run(() => {
          this.closeActiveInfoWindow();
          infoWindow.open(this.map, marker);
          this.activeInfoWindow = infoWindow;
        });
      });

      this.markers.push({ marker, task });
    });

    if (this.markers.length === 1) {
      const t = tasksWithLocation[0];
      this.map.setCenter({ lat: t.latitude!, lng: t.longitude! });
      this.map.setZoom(15);
    } else if (this.markers.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      this.markers.forEach(m => bounds.extend(m.marker.getPosition()));
      this.map.fitBounds(bounds);
    }
  }

  private buildInfoWindowContent(task: Task, color: string): string {
    const icon     = CATEGORY_ICONS[task.category  || 'other'];
    const label    = CATEGORY_LABELS[task.category || 'other'];
    const dueStr   = task.dueDate
      ? new Date(task.dueDate).toLocaleString('uk-UA')
      : null;
    const statusBadge = task.completed
      ? `<span style="background:#d4edda;color:#27ae60;border-radius:8px;padding:2px 10px;font-size:11px;font-weight:700;">✅ Виконано</span>`
      : `<span style="background:#fff3cd;color:#f39c12;border-radius:8px;padding:2px 10px;font-size:11px;font-weight:700;">⏳ В процесі</span>`;

    return `
      <div style="font-family:'Nunito',sans-serif;min-width:200px;max-width:260px;padding:0;">

        <div style="
          background:${color};
          padding:10px 14px 8px;
          border-radius:4px 4px 0 0;
        ">
          <div style="
            font-size:14px;
            font-weight:800;
            color:white;
            ${task.completed ? 'text-decoration:line-through;opacity:0.8;' : ''}
          ">${icon} ${task.title}</div>
        </div>

        <div style="padding:10px 14px 12px;background:white;">

          ${task.description ? `
          <div style="font-size:13px;color:#444;margin-bottom:8px;line-height:1.4;">
            ${task.description}
          </div>` : ''}

          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <span style="
              background:${color}22;
              color:${color};
              border-radius:8px;
              padding:2px 10px;
              font-size:11px;
              font-weight:700;
            ">${icon} ${label}</span>
            ${statusBadge}
          </div>

          ${dueStr ? `
          <div style="font-size:12px;color:#667eea;margin-bottom:4px;">
            📅 ${dueStr}
          </div>` : ''}

          <div style="font-size:11px;color:#999;margin-top:4px;">
            📍 ${task.latitude?.toFixed(4)}, ${task.longitude?.toFixed(4)}
          </div>

        </div>
      </div>
    `;
  }

  async toggleNearby() {
    if (this.showingNearby) {
      this.showingNearby = false;
      this.renderMarkers(this.allTasks);
      return;
    }

    this.loadingNearby = true;
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000,
      });
      this.myLat = pos.coords.latitude;
      this.myLng = pos.coords.longitude;

      new google.maps.Marker({
        position: { lat: this.myLat!, lng: this.myLng! },
        map:      this.map,
        title:    'Ваше місцезнаходження',
        icon: {
          path:         google.maps.SymbolPath.CIRCLE,
          scale:        10,
          fillColor:    '#4285F4',
          fillOpacity:  1,
          strokeColor:  'white',
          strokeWeight: 3,
        },
      });

      this.map.setCenter({ lat: this.myLat!, lng: this.myLng! });

      const nearby = this.allTasks.filter(t => {
        if (!t.latitude || !t.longitude) return false;
        const dist = google.maps.geometry.spherical.computeDistanceBetween(
          new google.maps.LatLng(this.myLat!, this.myLng!),
          new google.maps.LatLng(t.latitude, t.longitude)
        );
        return dist <= 1000;
      });

      this.showingNearby = true;
      this.renderMarkers(nearby);

    } catch (e) {
      console.error('toggleNearby error:', e);
    } finally {
      this.loadingNearby = false;
    }
  }

  goBack() { this.router.navigate(['/home']); }
}