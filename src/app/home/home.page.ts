import { Component, OnInit } from '@angular/core';
import { TaskService, Task } from '../services/task.service';
import { AuthService } from '../services/auth.service';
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
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController
  ) {}

  ngOnInit() {
    // Підписуємось на real-time оновлення з Firestore
    this.taskService.getTasks().subscribe(tasks => {
      this.tasks = tasks;
    });
  }

  goToAdd() {
    this.router.navigate(['/task-details']);
  }

  goToEdit(task: Task) {
    this.router.navigate(['/task-details', task.id]);
  }

  async toggle(task: Task) {
    await this.taskService.toggleComplete(task.id!, task.completed);
    const msg = !task.completed ? '✅ Завдання виконано!' : '↩️ Позначено як невиконане';
    await this.showToast(msg, !task.completed ? 'success' : 'warning');
  }

  async delete(task: Task) {
    await this.taskService.deleteTask(task.id!);
    await this.showToast('🗑️ Завдання видалено', 'danger');
  }

  async logout() {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }

  async showToast(message: string, color: string = 'success') {
    const toast = await this.toastCtrl.create({
      message, duration: 2000, position: 'top', color,
      buttons: [{ text: '✕', role: 'cancel' }]
    });
    toast.present();
  }
}