import { Injectable } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, deleteDoc, updateDoc, doc, query, where
} from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { AuthService } from './auth.service';
import { Observable, from, switchMap } from 'rxjs';

export type TaskCategory = 'study' | 'work' | 'home' | 'other';

export interface Task {
  id?: string;
  title: string;
  description?: string;
  completed: boolean;
  userId: string;
  photoUrl?: string;
  photoPath?: string;
  photoBase64?: string;
  dueDate?: string;
  category?: TaskCategory;
  latitude?: number;
  longitude?: number;
}

@Injectable({ providedIn: 'root' })
export class TaskService {

  private storageBucket = 'todo-app-9c681.firebasestorage.app';

  constructor(
    private firestore: Firestore,
    private auth: Auth,
    private authService: AuthService
  ) {}

  async init() {}

  getTasks(): Observable<Task[]> {
    return from(this.authService.getUserId()).pipe(
      switchMap(userId => {
        const ref = collection(this.firestore, 'tasks');
        const q = query(ref, where('userId', '==', userId));
        return collectionData(q, { idField: 'id' }) as Observable<Task[]>;
      })
    );
  }

  async addTask(
    title: string,
    description: string = '',
    dueDate?: string,
    photoBase64?: string,
    category?: TaskCategory,
    latitude?: number,
    longitude?: number
  ) {
    const userId = await this.authService.getUserId();
    let photoUrl: string | undefined;
    let photoPath: string | undefined;

    if (photoBase64) {
      const result = await this.uploadPhoto(photoBase64, userId!);
      photoUrl = result.url;
      photoPath = result.path;
    }

    const ref = collection(this.firestore, 'tasks');
    return addDoc(ref, {
      title,
      description,
      completed: false,
      userId,
      ...(dueDate ? { dueDate } : {}),
      ...(photoUrl ? { photoUrl, photoPath } : {}),
      category: category || 'other',
      ...(latitude !== undefined ? { latitude } : {}),
      ...(longitude !== undefined ? { longitude } : {}),
    });
  }

  async updateTask(task: Task, newPhotoBase64?: string) {
    const docRef = doc(this.firestore, 'tasks', task.id!);
    let photoUrl = task.photoUrl;
    let photoPath = task.photoPath;

    if (newPhotoBase64) {
      const userId = await this.authService.getUserId();
      const result = await this.uploadPhoto(newPhotoBase64, userId!);
      photoUrl = result.url;
      photoPath = result.path;
    }

    return updateDoc(docRef, {
      title: task.title,
      description: task.description,
      ...(task.dueDate !== undefined ? { dueDate: task.dueDate } : {}),
      ...(photoUrl ? { photoUrl, photoPath } : {}),
      category: task.category || 'other',
      ...(task.latitude !== undefined ? { latitude: task.latitude } : {}),
      ...(task.longitude !== undefined ? { longitude: task.longitude } : {}),
    });
  }

  async deleteTask(id: string, photoPath?: string) {
    const docRef = doc(this.firestore, 'tasks', id);
    return deleteDoc(docRef);
  }

  async toggleComplete(id: string, current: boolean) {
    const docRef = doc(this.firestore, 'tasks', id);
    return updateDoc(docRef, { completed: !current });
  }

  private async uploadPhoto(base64: string, userId: string): Promise<{ url: string; path: string }> {
    const token = await this.auth.currentUser?.getIdToken();
    if (!token) throw new Error('Не авторизовано');

    const path = `tasks/${userId}/${Date.now()}.jpg`;
    const encodedPath = encodeURIComponent(path);
    const uploadUrl = `https://firebasestorage.googleapis.com/v0/b/${this.storageBucket}/o?name=${encodedPath}`;

    const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
    const byteCharacters = atob(base64Data);
    const byteArray = new Uint8Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteArray[i] = byteCharacters.charCodeAt(i);
    }
    const blob = new Blob([byteArray], { type: 'image/jpeg' });

    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Firebase ${token}`,
        'Content-Type': 'image/jpeg',
      },
      body: blob,
    });

    if (!response.ok) throw new Error('Помилка завантаження фото');

    const data = await response.json();
    const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${this.storageBucket}/o/${encodedPath}?alt=media&token=${data.downloadTokens}`;

    return { url: downloadUrl, path };
  }
}