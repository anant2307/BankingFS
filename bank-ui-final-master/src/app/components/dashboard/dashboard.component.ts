import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService, Transaction } from '../../auth.service';
import { finalize, timeout } from 'rxjs/operators';
import { ChangeDetectorRef } from '@angular/core';

@Component({
  selector: 'app-dashboard.component',
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  user: any = null;
  balance: number = 0;
  recentTransactions: Transaction[] = [];
  isLoading: boolean = false;

  constructor(
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.loadDashboardData();
  }

  loadDashboardData(): void {
    this.isLoading = true;

    // Refresh account details explicitly
    this.authService.fetchAccountDetails().subscribe({
      next: (user) => {
        this.user = user;
        // After user is loaded, load transactions
        this.loadTransactions();
      },
      error: (err) => {
        console.error('Dashboard: Error fetching account details', err);
        this.isLoading = false; // Stop loading even if error
      }
    });

    // Get current balance stream
    this.authService.balance$.subscribe(balance => {
      this.balance = balance;
    });
  }

  loadTransactions(): void {
    this.authService.getTransactions()
      .pipe(
        timeout(5000), // Force error if request takes > 5s
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges(); // Force UI update
        })
      )
      .subscribe({
        next: (transactions) => {
          // Normalize types to lowercase to match UI logic
          this.recentTransactions = transactions.slice(0, 5).map(t => ({
            ...t,
            type: t.type ? t.type.toLowerCase() : 'unknown'
          }));
        },
        error: (err) => {
          console.error('Dashboard: Error loading transactions', err);
          // isLoading handled in finalize
        }
      });
  }

  getTotalDeposits(): number {
    return this.recentTransactions
      .filter(t => t.type === 'deposit')
      .reduce((sum, t) => sum + t.amount, 0);
  }

  getTotalWithdrawals(): number {
    return this.recentTransactions
      .filter(t => t.type === 'withdraw')
      .reduce((sum, t) => sum + t.amount, 0);
  }

  getTotalTransfers(): number {
    return this.recentTransactions
      .filter(t => t.type === 'transfer')
      .reduce((sum, t) => sum + t.amount, 0);
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  }

  formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  getTransactionTypeIcon(type: string): string {
    switch (type) {
      case 'deposit':
        return '⬆️';
      case 'withdraw':
        return '⬇️';
      case 'transfer':
        return '🔄';
      default:
        return '💳';
    }
  }

  getTransactionTypeClass(type: string): string {
    switch (type) {
      case 'deposit':
        return 'transaction-deposit';
      case 'withdraw':
        return 'transaction-withdraw';
      case 'transfer':
        return 'transaction-transfer';
      default:
        return '';
    }
  }
}
