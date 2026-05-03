import { Injectable } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, deleteDoc, updateDoc, doc, query, where
} from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { AuthService } from './auth.service';
import { Observable, from, switchMap } from 'rxjs';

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
}

@Injectable({ providedIn: 'root' })
export class TaskService {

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

  async addTask(title: string, description: string = '', dueDate?: string, photoBase64?: string) {
    const userId = await this.authService.getUserId();

    const ref = collection(this.firestore, 'tasks');
    return addDoc(ref, {
      title,
      description,
      completed: false,
      userId,
      ...(dueDate ? { dueDate } : {}),
      ...(photoBase64 ? { photoBase64 } : {}),
    });
  }

  async updateTask(task: Task, newPhotoBase64?: string) {
    const docRef = doc(this.firestore, 'tasks', task.id!);

    return updateDoc(docRef, {
      title: task.title,
      description: task.description,
      ...(task.dueDate !== undefined ? { dueDate: task.dueDate } : {}),
      ...(newPhotoBase64
        ? { photoBase64: newPhotoBase64 }
        : { photoBase64: task.photoBase64 ?? null }),
    });
  }

  async deleteTask(id: string) {
    const docRef = doc(this.firestore, 'tasks', id);
    return deleteDoc(docRef);
  }

  async toggleComplete(id: string, current: boolean) {
    const docRef = doc(this.firestore, 'tasks', id);
    return updateDoc(docRef, { completed: !current });
  }
}