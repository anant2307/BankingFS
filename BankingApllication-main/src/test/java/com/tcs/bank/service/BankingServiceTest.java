package com.tcs.bank.service;

import com.tcs.bank.model.Account;
import com.tcs.bank.model.IdType;
import com.tcs.bank.model.Transaction;
import com.tcs.bank.repository.AccountRepository;
import com.tcs.bank.repository.TransactionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class BankingServiceTest {

    @Mock
    private AccountRepository repo;

    @Mock
    private TransactionRepository transactionRepo;

    @Mock
    private PasswordEncoder encoder;

    @InjectMocks
    private BankingService bankingService;

    private Account testAccount;

    @BeforeEach
    void setUp() {
        testAccount = new Account();
        testAccount.setId(1L);
        testAccount.setUsername("testuser");
        testAccount.setPasswordHash("encodedPassword");
        testAccount.setBalance(1000.0);
        testAccount.setAccountNumber(1234567890L);
    }

    // 1. Test Register Success
    @Test
    void testRegisterSuccess() {
        when(repo.findByUsername(anyString())).thenReturn(null);
        when(encoder.encode(anyString())).thenReturn("encodedPassword");
        when(repo.save(any(Account.class))).thenReturn(testAccount);

        Account result = bankingService.register(
                "testuser", "test@example.com", "password", 1000.0,
                "Test User", LocalDate.of(1990, 1, 1), "Address",
                IdType.PAN, "ABCDE1234F");

        assertNotNull(result);
        assertEquals("testuser", result.getUsername());
        verify(repo, times(1)).save(any(Account.class));
    }

    // 2. Test Register Duplicate Username
    @Test
    void testRegisterDuplicateUsername() {
        when(repo.findByUsername("testuser")).thenReturn(testAccount);

        assertThrows(IllegalArgumentException.class, () -> {
            bankingService.register(
                    "testuser", "test@example.com", "password", 1000.0,
                    "Test User", LocalDate.of(1990, 1, 1), "Address",
                    IdType.PAN, "ABCDE1234F");
        });

        verify(repo, never()).save(any(Account.class));
    }

    // 3. Test Login Success
    @Test
    void testLoginSuccess() {
        when(repo.findByUsername("testuser")).thenReturn(testAccount);
        when(encoder.matches("password", "encodedPassword")).thenReturn(true);

        Account result = bankingService.login("testuser", "password");

        assertNotNull(result);
        assertEquals("testuser", result.getUsername());
    }

    // 4. Test Login Failure (Wrong Password)
    @Test
    void testLoginFailure() {
        when(repo.findByUsername("testuser")).thenReturn(testAccount);
        when(encoder.matches("wrongpassword", "encodedPassword")).thenReturn(false);

        Account result = bankingService.login("testuser", "wrongpassword");

        assertNull(result);
    }

    // 5. Test Deposit Success
    @Test
    void testDepositSuccess() {
        when(repo.findByUsername("testuser")).thenReturn(testAccount);
        when(repo.save(any(Account.class))).thenReturn(testAccount);

        bankingService.depositByUsername("testuser", 500.0);

        assertEquals(1500.0, testAccount.getBalance());
        verify(repo, times(1)).save(testAccount);
        verify(transactionRepo, times(1)).save(any(Transaction.class));
    }

    // 6. Test Withdraw Success
    @Test
    void testWithdrawSuccess() {
        when(repo.findByUsername("testuser")).thenReturn(testAccount);
        when(repo.save(any(Account.class))).thenReturn(testAccount);

        bankingService.withdrawByUsername("testuser", 500.0);

        assertEquals(500.0, testAccount.getBalance());
        verify(repo, times(1)).save(testAccount);
        verify(transactionRepo, times(1)).save(any(Transaction.class));
    }

    // 7. Test Withdraw Insufficient Balance
    @Test
    void testWithdrawInsufficientBalance() {
        when(repo.findByUsername("testuser")).thenReturn(testAccount);

        assertThrows(IllegalArgumentException.class, () -> {
            bankingService.withdrawByUsername("testuser", 2000.0);
        });

        assertEquals(1000.0, testAccount.getBalance()); // Balance should not change
        verify(repo, never()).save(any(Account.class));
        verify(transactionRepo, never()).save(any(Transaction.class));
    }

    // 8. Test Transfer Success
    @Test
    void testTransferSuccess() {
        Account targetAccount = new Account();
        targetAccount.setId(2L);
        targetAccount.setAccountNumber(9876543210L);
        targetAccount.setBalance(500.0);

        when(repo.findByUsername("testuser")).thenReturn(testAccount);
        when(repo.findByAccountNumber(9876543210L)).thenReturn(targetAccount);

        bankingService.transferByUsername("testuser", 9876543210L, 200.0);

        assertEquals(800.0, testAccount.getBalance());
        assertEquals(700.0, targetAccount.getBalance());

        verify(repo, times(1)).save(testAccount);
        verify(repo, times(1)).save(targetAccount);
        verify(transactionRepo, times(2)).save(any(Transaction.class)); // 1 debit, 1 credit
    }
}
