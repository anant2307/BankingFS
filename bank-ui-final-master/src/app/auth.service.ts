import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap, catchError, throwError } from 'rxjs';

export interface User {
  id: number;
  email: string;
  username: string;
  fullName: string;
  accountNumber: string;
  balance: number;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface Transaction {
  id: number;
  type: string;
  amount: number;
  description: string;
  timestamp: string;
  targetAccountNumber?: string;
  balanceAfter: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly API_URL = 'http://localhost:9094/api';
  private readonly USER_KEY = 'bank_app_user';

  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  private currentUserSubject = new BehaviorSubject<User | null>(this.getStoredUser());
  public currentUser$ = this.currentUserSubject.asObservable();

  private isLoggedInSubject = new BehaviorSubject<boolean>(!!this.getStoredUser());
  public isLoggedIn$ = this.isLoggedInSubject.asObservable();

  private balanceSubject = new BehaviorSubject<number>(0);
  public balance$ = this.balanceSubject.asObservable();

  constructor() {
    if (this.isLoggedIn()) {
      this.fetchAccountDetails().subscribe();
    }
  }

  login(credentials: LoginCredentials): Observable<any> {
    return this.http.post(`${this.API_URL}/auth/login`, credentials, { responseType: 'text' }).pipe(
      tap(() => {
        this.isLoggedInSubject.next(true);
      }),
      tap(() => this.fetchAccountDetails().subscribe()),
      catchError(err => {
        console.error('Login error:', err);
        return throwError(() => new Error(err.error?.message || 'Login failed'));
      })
    );
  }

  register(userData: any): Observable<any> {
    // Map Angular form fields to Spring Boot DTO fields
    const payload = {
      username: userData.username,
      email: userData.email,
      password: userData.password,
      fullName: userData.fullName,
      dateOfBirth: userData.dateOfBirth, // renamed from dob
      residentialAddress: userData.residentialAddress,
      idType: userData.idType.toUpperCase().replace('-', '_'), // e.g. 'drivers-license' -> 'DRIVING_LICENCE'
      idNo: userData.idNo, // renamed from idNumber
      initialBalance: 1000.0 // Default initial balance
    };

    return this.http.post(`${this.API_URL}/auth/register`, payload, { responseType: 'text' }).pipe(
      catchError(err => {
        console.error('Registration error:', err);
        return throwError(() => new Error(err.error?.message || 'Registration failed'));
      })
    );
  }

  logout(): void {
    if (this.isBrowser) {
      localStorage.removeItem(this.USER_KEY);
    }
    this.currentUserSubject.next(null);
    this.isLoggedInSubject.next(false);
  }

  isLoggedIn(): boolean {
    return !!this.getStoredUser();
  }

  private getStoredUser(): User | null {
    if (this.isBrowser) {
      const userStr = localStorage.getItem(this.USER_KEY);
      return userStr ? JSON.parse(userStr) : null;
    }
    return null;
  }

  fetchAccountDetails(): Observable<User> {
    return this.http.get<User>(`${this.API_URL}/account`).pipe(
      tap(user => {
        if (this.isBrowser) {
          localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        }
        this.currentUserSubject.next(user);
        this.balanceSubject.next(user.balance);
      })
    );
  }

  deposit(amount: number): Observable<any> {
    return this.http.post(`${this.API_URL}/account/deposit`, null, {
      params: { amount: amount.toString() },
      responseType: 'text'
    }).pipe(
      tap(() => this.fetchAccountDetails().subscribe())
    );
  }

  withdraw(amount: number): Observable<any> {
    return this.http.post(`${this.API_URL}/account/withdraw`, null, {
      params: { amount: amount.toString() },
      responseType: 'text'
    }).pipe(
      tap(() => this.fetchAccountDetails().subscribe())
    );
  }

  transfer(amount: number, targetAccountNumber: string): Observable<any> {
    return this.http.post(`${this.API_URL}/account/transfer`, null, {
      params: {
        targetAccountNumber: targetAccountNumber,
        amount: amount.toString()
      },
      responseType: 'text'
    }).pipe(
      tap(() => this.fetchAccountDetails().subscribe())
    );
  }

  getTransactions(): Observable<Transaction[]> {
    return this.http.get<Transaction[]>(`${this.API_URL}/account/transactions`);
  }
}

