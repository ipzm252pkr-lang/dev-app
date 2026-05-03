import { Injectable } from '@angular/core';
import {
  Auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
} from '@angular/fire/auth';
import { Firestore, doc, setDoc } from '@angular/fire/firestore';
import { Storage } from '@ionic/storage-angular';

@Injectable({ providedIn: 'root' })
export class AuthService {

  constructor(
    private auth: Auth,
    private firestore: Firestore,
    private storage: Storage
  ) {
    this.storage.create();
  }

  async register(email: string, password: string, extraData: any) {
    const cred = await createUserWithEmailAndPassword(this.auth, email, password);
    const uid = cred.user.uid;
    await setDoc(doc(this.firestore, 'users', uid), {
      uid, email,
      username: extraData.username,
      phone: extraData.phone || '',
      birthDate: extraData.birthDate || '',
    });
    await this.storage.set('userId', uid);
    return cred;
  }

  async login(email: string, password: string) {
    const cred = await signInWithEmailAndPassword(this.auth, email, password);
    await this.storage.set('userId', cred.user.uid);
    return cred;
  }

  async logout() {
    await this.storage.remove('userId');
    return signOut(this.auth);
  }

  async getUserId(): Promise<string | null> {
    return this.storage.get('userId');
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(this.auth, email);
  }
}