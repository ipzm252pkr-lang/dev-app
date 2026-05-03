import { Injectable } from '@angular/core';
import {
  Firestore, collection, collectionData,
  addDoc, deleteDoc, updateDoc, doc, query, where
} from '@angular/fire/firestore';
import { AuthService } from './auth.service';
import { Observable, from, switchMap } from 'rxjs';

export interface Task {
  id?: string;
  title: string;
  description?: string;
  completed: boolean;
  userId: string;
}

@Injectable({ providedIn: 'root' })
export class TaskService {

  constructor(
    private firestore: Firestore,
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

  async addTask(title: string, description: string = '') {
    const userId = await this.authService.getUserId();
    const ref = collection(this.firestore, 'tasks');
    return addDoc(ref, { title, description, completed: false, userId });
  }

  async updateTask(task: Task) {
    const ref = doc(this.firestore, 'tasks', task.id!);
    return updateDoc(ref, { title: task.title, description: task.description });
  }

  async deleteTask(id: string) {
    const ref = doc(this.firestore, 'tasks', id);
    return deleteDoc(ref);
  }

  async toggleComplete(id: string, current: boolean) {
    const ref = doc(this.firestore, 'tasks', id);
    return updateDoc(ref, { completed: !current });
  }
}