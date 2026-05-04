import { Component } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Storage } from '@ionic/storage-angular';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  constructor(
    private translate: TranslateService,
    private storage: Storage,
  ) {
    this.initApp();
  }

  async initApp() {
    const storage = await this.storage.create();
    this.translate.addLangs(['uk', 'en']);
    this.translate.setDefaultLang('uk');
    const savedLang = await storage.get('appLang');
    this.translate.use(savedLang ?? 'uk');
  }
}