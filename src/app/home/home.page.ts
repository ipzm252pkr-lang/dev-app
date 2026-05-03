import { Component, OnInit } from '@angular/core';
import { TaskService, Task } from '../services/task.service';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {
  tasks: Task[] = [];

  constructor(
    private taskService: TaskService,
    private router: Router,
    private toastCtrl: ToastController
  ) {}

  async ngOnInit() {
    await this.taskService.init();
  }

  async ionViewWillEnter() {
    this.tasks = await this.taskService.getTasks();
  }

  goToAdd() {
    this.router.navigate(['/task-details']);
  }

  goToEdit(task: Task) {
    this.router.navigate(['/task-details', task.id]);
  }

  async toggle(task: Task) {
    await this.taskService.toggleComplete(task.id);
    this.tasks = await this.taskService.getTasks();
    const updated = this.tasks.find(t => t.id === task.id);
    const msg = updated?.completed ? '✅ Завдання виконано!' : '↩️ Позначено як невиконане';
    const color = updated?.completed ? 'success' : 'warning';
    await this.showToast(msg, color);
  }

  async delete(task: Task) {
    await this.taskService.deleteTask(task.id);
    this.tasks = await this.taskService.getTasks();
    await this.showToast('🗑️ Завдання видалено', 'danger');
  }

  async showToast(message: string, color: string = 'success') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      position: 'top',  // змінили на top
      color,
      buttons: [{ text: '✕', role: 'cancel' }]
    });
    toast.present();
  }
}