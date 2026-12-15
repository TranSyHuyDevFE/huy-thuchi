import { Component, OnInit, ViewChild } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { Pet } from '../interfaces/pets.interfaces';
import { FakeApiService } from '../services/fake-api.service';
import { SearchItemService } from '../services/search-item.service';
import { VotingService } from '../services/voting.service';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { WalletService } from '../services/wallet.service';
import { AbstractControl } from '@angular/forms';
import { ModalController } from '@ionic/angular';
import { EditWalletModalComponent } from '../components/edit-wallet-modal/edit-wallet-modal.component';
@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {
  data: Pet[] = [];
  loading = false;
  loadingVote = false;
  walletName = '';
  walletAmount: number | null = null;
  walletForm: FormGroup;
  private destroy$ = new Subject<void>();
  dataWallet: any[] = [];
  getWallets: any;
  totals: any = 0;
  isModalOpen = false;
  selectedWallet: any = {};
  dataSum: any[] = [];
  availableYears: number[] = [];
  selectedYear: number | null = null;
  yearlySummary: { total_expense: number; total_income: number; month_count: number } | null = null;
  showTotalBalance = false;

  
  constructor(public fakeApi: FakeApiService,
    public searchS: SearchItemService,
    public walletS: WalletService,
    public voteS: VotingService,
    private router: Router,
    private alert: AlertController,
    private modalController: ModalController,
    private fb: FormBuilder) {
    this.walletForm = this.fb.group({
      name: ['', Validators.required],
      balance: ['', [Validators.required, this.customAmountValidator]],
    });
  }

  ngOnInit(): void { 
  }


  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.searchS.destroy();
  }

  ionViewWillEnter() {
    this.loadData();
  }

  loadData() {
    this.walletS.getWallets().pipe(takeUntil(this.destroy$)).subscribe({
      next: (data) => {
        this.dataWallet = data;
        this.totals = this.dataWallet.reduce((sum, wallet) => sum + wallet.balance, 0);
      },
      error: (err) => { console.error(err); }
    })
    this.walletS.getSum().pipe(takeUntil(this.destroy$)).subscribe({
      next: (data) => {
        console.log("dataaaa", data)
        this.dataSum = data.sort((a: any, b: any) =>
          new Date(b.month_start).getTime() - new Date(a.month_start).getTime()
        );
        this.initYearlySummary();
        // this.totals = this.dataWallet.reduce((sum, wallet) => sum + wallet.balance, 0);
      },
      error: (err) => { console.error(err); }
    })

    // this.fakeApi.getListPet().pipe(takeUntil(this.destroy$))
    //   .subscribe({
    //     next: (data) => { this.data = data; },
    //     error: (err) => { console.error(err); },
    //   });
  }

  logout() {
    this.showTotalBalance = false;
    localStorage.removeItem('authTimestamp');
    this.router.navigate(['/auth']);
  }

  toggleTotalBalance() {
    this.showTotalBalance = !this.showTotalBalance;
  }

  goDetail(wallet: any) {
    this.router.navigate(['/details', { id: wallet.id }]);
  }

  customAmountValidator(control: AbstractControl) {
    const value = control.value?.toString().toLowerCase();
    if (!value) return { required: true };
    const isValid = /^[0-9]+(\.?[0-9]*)?k?$/.test(value);
    return isValid ? null : { invalidAmount: true };
  }

  onAmountChange(event: any) {
    let inputValue = event.target.value.toLowerCase();
    let numericValue = parseFloat(inputValue.replace(/[^\d]/g, ''));
    if (inputValue.includes('k')) {
      numericValue *= 1000;
    }
    this.walletForm.controls['balance'].setValue(numericValue);
  }

  async deleteWallet(id: string) {
    const alert = await this.alert.create({
      header: 'Xác nhận xóa',
      message: 'Bạn có chắc chắn muốn xóa ví này?',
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
            this.confirmDelete(id);
          }
        }
      ]
    });

    await alert.present();
  }

  async confirmDelete(walletId: string) {
    if (!walletId) return;

    this.walletS.deleteWallet(walletId).subscribe({
      next: () => {
        this.dataWallet = this.dataWallet.filter(w => w.id !== walletId);
        this.loadData();
      },
      error: (err) => {
        this.AlertErr();
      }
    });
  }

  async AlertErr() {
    const alert = await this.alert.create({
      header: 'Lỗi xóa ví!',
      message: 'Hãy xóa hết các giao dịch liên quan đến ví này trước khi xóa.',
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

  async addWallet() {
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
              this.createWallet();
            }
          }
        ]
      });
      await alert.present();
    } else {
      alert("Liên hệ sỹ huy");
    }
  }

  createWallet() {
    if (this.walletForm.valid) {
      const newWallet = this.walletForm.value;

      this.walletS.addWallet(newWallet).subscribe({
        next: (res) => {
          this.loadData();
          this.walletForm.reset();
        },
        error: (err) => {
          alert("Liên hệ sỹ huy");
          console.error('Lỗi khi thêm ví:', err);
        }
      });
    }
  }

  initYearlySummary() {
    const years = new Set<number>();
    for (const item of this.dataSum) {
      const year = new Date(item.month_start).getFullYear();
      if (!isNaN(year)) {
        years.add(year);
      }
    }
    this.availableYears = Array.from(years).sort((a, b) => b - a);
    if (this.availableYears.length === 0) {
      this.selectedYear = null;
      this.yearlySummary = null;
      return;
    }
    if (this.selectedYear === null || !this.availableYears.includes(this.selectedYear)) {
      this.selectedYear = this.availableYears[0];
    }
    this.updateYearlySummary();
  }

  selectYear(year: number) {
    this.selectedYear = year;
    this.updateYearlySummary();
  }

  updateYearlySummary() {
    if (this.selectedYear === null) {
      this.yearlySummary = null;
      return;
    }
    const itemsInYear = this.dataSum.filter(
      (item) => new Date(item.month_start).getFullYear() === this.selectedYear
    );
    this.yearlySummary = itemsInYear.reduce(
      (acc, item) => ({
        total_expense: acc.total_expense + (Number(item.total_expense) || 0),
        total_income: acc.total_income + (Number(item.total_income) || 0),
        month_count: acc.month_count + 1,
      }),
      { total_expense: 0, total_income: 0, month_count: 0 }
    );
  }

  getPieData(sum: any) {
    const r = 40;
    const circumference = 2 * Math.PI * r;
    const total = (sum.total_expense || 0) + (sum.total_income || 0);
    if (total === 0) {
      return { expDash: 0, incDash: circumference, circumference, incOffset: 0, expPct: 0, incPct: 0 };
    }
    const expDash = (sum.total_expense / total) * circumference;
    const incDash = (sum.total_income / total) * circumference;
    const expPct = Math.round((sum.total_expense / total) * 100);
    return { expDash, incDash, circumference, incOffset: -expDash, expPct, incPct: 100 - expPct };
  }

  onSearchChange(event: CustomEvent) {
    const value = event.detail.value;
    this.loading = true;
    this.searchS.search(value);
  }

  onVote(id: number) {
    this.loadingVote = true;
    this.voteS.vote(id);
    this.voteS.destroy();
  }

  async openEditModal(walletId: string) {
    const modal = await this.modalController.create({
      component: EditWalletModalComponent,
      componentProps: { walletId , showWallet: true},
    });

    await modal.present();
    const { data } = await modal.onDidDismiss();
    if (data) {
      this.loadData();
    }
  }

}
