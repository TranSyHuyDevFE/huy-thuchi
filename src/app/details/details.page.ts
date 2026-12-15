import { Component, OnInit } from '@angular/core';
import { AlertController } from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { WalletService } from '../services/wallet.service';
import { SoundService } from '../services/sound.service';
import { AbstractControl } from '@angular/forms';
import { ModalController } from '@ionic/angular';
import { EditTransModalComponent } from '../components/edit-trans-modal/edit-trans-modal.component';
@Component({
  selector: 'app-details',
  templateUrl: './details.page.html',
  styleUrls: ['./details.page.scss'],
  standalone: false,
})
export class DetailsPage implements OnInit {
  walletForm: FormGroup;
  walletId: string | null = null;
  wallet: any;
  transactions: any[] = [];
  transactionStats: any[] = [];
  selectedStatIdx = 0;
  filterType: 'all' | 'expense' | 'income' = 'all';
  filterMonth = 'all';
  showHistory = false;

  get selectedStat() { return this.transactionStats[this.selectedStatIdx] ?? null; }

  get availableMonths(): string[] {
    const months = this.transactions.map(t => {
      const d = new Date(t.created_at);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
    return ['all', ...Array.from(new Set(months)).sort((a, b) => b.localeCompare(a))];
  }

  get filteredTransactions(): any[] {
    return this.transactions.filter(t => {
      const typeMatch = this.filterType === 'all'
        || (this.filterType === 'expense' && t.status === 1)
        || (this.filterType === 'income' && t.status === 2);
      const d = new Date(t.created_at);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthMatch = this.filterMonth === 'all' || this.filterMonth === monthKey;
      return typeMatch && monthMatch;
    });
  }

  formatMonth(key: string): string {
    if (key === 'all') return 'Tất cả';
    const [y, m] = key.split('-');
    return `${m}/${y}`;
  }
  constructor(private route: ActivatedRoute, private router: Router,
    private walletService: WalletService,
    private sound: SoundService,
    private alert: AlertController,
    private modalController: ModalController,
    private fb: FormBuilder) {
    this.walletForm = this.fb.group({
      note: ['', Validators.required],
      amount: ['', [Validators.required, this.customAmountValidator]],
    });
  }

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      this.walletId = params.get('id');
      this.showHistory = false;
      this.loadWalletDetails();
      this.getTransactions();
    });
  }

  toggleHistory() {
    this.showHistory = !this.showHistory;
  }

  customAmountValidator(control: AbstractControl) {
    const value = control.value?.toString().toLowerCase();
    if (!value) return { required: true };
    const isValid = /^[0-9]+(\.?[0-9]*)?k?$/.test(value);
    return isValid ? null : { invalidAmount: true };
  }

  goBack() {
    this.router.navigate(['/']);
  }

  loadWalletDetails() {
    if (this.walletId) {
      this.walletService.getWalletById(this.walletId).subscribe(data => {
        this.wallet = data;
        this.walletForm.patchValue({
          name: this.wallet.name,
          balance: this.wallet.balance
        });
      });
      this.walletService.getTransactionStats(this.walletId).subscribe((data) => {
        this.transactionStats = data;
        console.log(this.transactionStats);
      });
    }
  }

  getTransactions() {
    if (this.walletId) {
      this.walletService.getTransactionsByWalletId(this.walletId).subscribe({
        next: (data) => {
          this.transactions = data.sort((a: any, b: any) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        },
        error: (err) => console.error("API Error:", err)
      });
    }
  }
  deleteAllTransaction() {
    this.AlertErr("Lien he Dev Huy Tran de xoa database!")
  }

  async addWallet(status: boolean) {
    if (this.walletForm.valid) {
      const alert = await this.alert.create({
        header: 'Xác nhận thêm ví',
        message: 'Bạn có chắc chắn muốn thêm ví không?',
        buttons: [
          {
            text: 'No',
            role: 'cancel',
            handler: () => {
              console.log('cancel');
            }
          },
          {
            text: 'Yes',
            handler: () => {
              this.addTransaction(status);
            }
          }
        ]
      });
      await alert.present();
    } else {
      console.log('invalid form');
    }
  }

  async deleteTransaction(transaction: boolean) {
    const alert = await this.alert.create({
      header: '😳',
      message: 'Xác nhận xóa giao dịch?',
      buttons: [
        {
          text: 'No',
          role: 'cancel',
          handler: () => {
            console.log('cancel');
          }
        },
        {
          text: 'Yes',
          handler: () => {
            this.deleteTransacitem(transaction);
          }
        }
      ]
    });
    await alert.present();
  }

  deleteTransacitem(transaction: any) {
    if (!transaction || !this.walletId) return;
    const currentWallet = this.wallet.find((w: { id: string | null; }) => w.id === this.walletId);
    if (!currentWallet) return;

    if (transaction.status == 1) {
      currentWallet.balance += transaction.amount;
    } else if (transaction.status == 2) {
      currentWallet.balance -= transaction.amount;
    }

    this.transactions = this.transactions.filter(t => t.id !== transaction.id);

    this.walletService.deleteTransaction(transaction.id).subscribe({
      next: () => {
        if (!this.walletId) return
        this.walletService.updateWallet(this.walletId, { balance: currentWallet.balance }).subscribe({
          next: () => {
            this.loadWalletDetails();
            this.getTransactions();
          },
          error: (err) => console.error('Error updating wallet:', err)
        });
      },
      error: (err) => console.error('Error deleting transaction:', err)
    });

  }


  addTransaction(isExpense: boolean) {
    isExpense ? this.sound.playTing() : this.sound.playMoney();
    if (this.walletForm.valid) {
      const { note, amount } = this.walletForm.value;
      const status = isExpense ? 1 : 2;
      const created_at = new Date().toISOString();
      const newBalance = isExpense ? this.wallet[0].balance - amount : this.wallet[0].balance + amount;
      if (this.walletId) {
        this.walletService.addTransaction(this.walletId, note, amount, status, created_at).subscribe({
          next: () => {
            if (this.walletId) {
              this.walletService.updateWalletBalance(this.walletId, newBalance).subscribe({
                next: () => {
                  this.wallet.balance = newBalance;
                  this.loadWalletDetails();
                  this.getTransactions();
                  this.walletForm.reset();
                },
                error: (err) => console.error(err)
              });
            }
          },
          error: (err) => console.error(err)
        });
      }
    } else {
      console.log('');
    }
  }

  edit() {
    this.AlertErr("Chua xong")
  }

  async AlertErr(mess: string) {
    const alert = await this.alert.create({
      header: '⚠️',
      message: mess,
      buttons: [
        {
          text: 'OKE',
          role: 'cancel',
          handler: () => {
            console.log('cancel');
          }
        }
      ]
    });
    await alert.present();
  }

  onAmountChange(event: any) {
    let inputValue = event.target.value.toLowerCase();
    let numericValue = parseFloat(inputValue.replace(/[^\d]/g, ''));
    if (inputValue.includes('k')) {
      numericValue *= 1000;
    }
    this.walletForm.controls['amount'].setValue(numericValue);
  }

  async openEditModal(dataTransi: any) {
    const modal = await this.modalController.create({
      component: EditTransModalComponent,
      componentProps: { dataTransi },
    });

    await modal.present();
    const { data } = await modal.onDidDismiss();
    if (data) {
      this.loadWalletDetails();
      this.getTransactions();
    }
  }
}
