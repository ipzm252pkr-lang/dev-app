import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage-angular';

export interface Task {
  id: number;
  title: string;
  description?: string;  
  completed: boolean;
}

@Injectable({
  providedIn: 'root'  
})
export class TaskService {
  private STORAGE_KEY = 'tasks'; 

  constructor(private storage: Storage) {}

   async init() {
    await this.storage.create();
  }

  async getTasks(): Promise<Task[]> {
    const tasks = await this.storage.get(this.STORAGE_KEY);
    return tasks || [];  
  }

  async addTask(title: string, description: string): Promise<void> {
    const tasks = await this.getTasks();
    const newTask: Task = {
      id: Date.now(), 
      title,
      description,
      completed: false
    };
    tasks.push(newTask);
    await this.storage.set(this.STORAGE_KEY, tasks);
  }

  async updateTask(updatedTask: Task): Promise<void> {
    const tasks = await this.getTasks();
    const index = tasks.findIndex(t => t.id === updatedTask.id);
    if (index !== -1) {
      tasks[index] = updatedTask;
      await this.storage.set(this.STORAGE_KEY, tasks);
    }
  }

  async deleteTask(id: number): Promise<void> {
    const tasks = await this.getTasks();
    const filtered = tasks.filter(t => t.id !== id);
    await this.storage.set(this.STORAGE_KEY, filtered);
  }

  async toggleComplete(id: number): Promise<void> {
    const tasks = await this.getTasks();
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      await this.storage.set(this.STORAGE_KEY, tasks);
    }
  }
}