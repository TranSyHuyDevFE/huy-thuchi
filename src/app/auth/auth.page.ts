import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { ToastController } from '@ionic/angular';
import { WalletService } from '../services/wallet.service';
import { SoundService } from '../services/sound.service';
import * as CryptoJS from 'crypto-js';

@Component({
  selector: 'app-auth',
  templateUrl: './auth.page.html',
  styleUrls: ['./auth.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
    imports: [IonicModule, FormsModule, CommonModule],
  
})
export class AuthPage {
  password = '';
  inputFocused = false;

  constructor(private authService: WalletService,
    private router: Router,
    private toastCtrl: ToastController,
    private sound: SoundService) {}

    verifyPassword() {
      const enteredPassword = this.password.trim();
      const hashedInput = CryptoJS.SHA256(enteredPassword).toString();
      console.log('Hashed Input:', hashedInput);

      this.authService.checkpass().subscribe({
        next: (res) => {
          const dbHash = res[0]?.pass?.trim();
          
          if (hashedInput === dbHash) {
            this.sound.playLogin();
            localStorage.setItem('authTimestamp', Date.now().toString());
            setTimeout(() => this.router.navigate(['/home']), 500);
          } else {
            this.showToast('❌ Sai mật khẩu!');
          }
        },
        error: (err) => {
          this.showToast('⚠️',);
        },
      });
    }
  
    async showToast(msg: string) {
      const toast = await this.toastCtrl.create({
        message: msg,
        duration: 2000,
        color: 'danger',
        position: 'top',
      });
      toast.present();
    }
}
