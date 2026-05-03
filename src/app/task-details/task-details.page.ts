import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TaskService, Task } from '../services/task.service';
import { ToastController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-task-details',
  templateUrl: './task-details.page.html',
  styleUrls: ['./task-details.page.scss'],
  standalone: false,
})
export class TaskDetailsPage implements OnInit {
  form: FormGroup;
  taskId: string | null = null;
  isEdit = false;

  constructor(
    private fb: FormBuilder,
    private taskService: TaskService,
    private router: Router,
    private route: ActivatedRoute,
    private toastCtrl: ToastController
  ) {
    this.form = this.fb.group({
      title: ['', Validators.required],
      description: ['']
    });
  }

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.taskId = id;
      this.isEdit = true;
      const tasks = await firstValueFrom(this.taskService.getTasks());
      const task = tasks.find(t => t.id === this.taskId);
      if (task) {
        this.form.setValue({
          title: task.title,
          description: task.description || ''
        });
      }
    }
  }

  async save() {
    if (this.form.invalid) return;
    const { title, description } = this.form.value;

    if (this.isEdit && this.taskId) {
      const tasks = await firstValueFrom(this.taskService.getTasks());
      const task = tasks.find(t => t.id === this.taskId)!;
      await this.taskService.updateTask({ ...task, title, description });
      await this.showToast('Завдання оновлено!');
    } else {
      await this.taskService.addTask(title, description);
      await this.showToast('Завдання додано!');
    }

    this.router.navigate(['/home']);
  }

  async showToast(message: string) {
    const toast = await this.toastCtrl.create({
      message, duration: 2000, position: 'top', color: 'success',
      buttons: [{ text: '✕', role: 'cancel' }]
    });
    toast.present();
  }

  goBack() {
    this.router.navigate(['/home']);
  }
}