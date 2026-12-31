import { db } from '../db/database';
import { getLocalDeviceId } from '../db/deviceContext';
import {
  assertIntegerRupiah,
  bumpSyncMetadata,
  createSyncMetadata,
  markTombstone,
  nowUtcIso,
} from '../db/syncHelpers';
import type {
  Account,
  AuditLog,
  Fund,
  PeriodLock,
  Transaction,
  TransactionType,
} from '../types/domain';

export interface LedgerSummary {
  totalBalance: number;
  fundBalances: Record<string, number>;
  accountBalances: Record<string, number>;
  monthIncome: number;
  monthExpense: number;
  monthNet: number;
}

/**
 * Computes balances per Fund, per Account, and monthly income/expense.
 * - Excludes soft-deleted (`deletedAt != null`) and `void` transactions.
 * - `transfer` moves balance between accounts ONLY; it never inflates income/expense or fund totals.
 */
export function computeLedgerSummary(
  transactions: Transaction[],
  funds: Fund[],
  accounts: Account[],
  currentMonthKey: string,
): LedgerSummary {
  const fundBalances: Record<string, number> = {};
  const accountBalances: Record<string, number> = {};

  for (const f of funds) {
    if (!f.deletedAt) fundBalances[f.id] = 0;
  }
  for (const a of accounts) {
    if (!a.deletedAt) accountBalances[a.id] = 0;
  }

  let monthIncome = 0;
  let monthExpense = 0;

  for (const tx of transactions) {
    if (tx.deletedAt || tx.status === 'void') continue;
    const amount = Math.trunc(tx.amount);
    const inMonth = tx.date.startsWith(currentMonthKey);

    if (tx.type === 'income') {
      fundBalances[tx.fundId] = (fundBalances[tx.fundId] ?? 0) + amount;
      accountBalances[tx.accountId] = (accountBalances[tx.accountId] ?? 0) + amount;
      if (inMonth) monthIncome += amount;
    } else if (tx.type === 'expense') {
      fundBalances[tx.fundId] = (fundBalances[tx.fundId] ?? 0) - amount;
      accountBalances[tx.accountId] = (accountBalances[tx.accountId] ?? 0) - amount;
      if (inMonth) monthExpense += amount;
    } else if (tx.type === 'transfer') {
      accountBalances[tx.accountId] = (accountBalances[tx.accountId] ?? 0) - amount;
      if (tx.toAccountId) {
        accountBalances[tx.toAccountId] = (accountBalances[tx.toAccountId] ?? 0) + amount;
      }
    }
  }

  const totalBalance = Object.values(fundBalances).reduce((acc, v) => acc + v, 0);

  return {
    totalBalance,
    fundBalances,
    accountBalances,
    monthIncome,
    monthExpense,
    monthNet: monthIncome - monthExpense,
  };
}

export interface ActivityRealization {
  incomeTotal: number;
  expenseTotal: number;
  absorptionPercent: number;
}

export function computeActivityRealization(
  activityId: string,
  budgetTarget: number,
  transactions: Transaction[],
): ActivityRealization {
  let incomeTotal = 0;
  let expenseTotal = 0;

  for (const tx of transactions) {
    if (tx.deletedAt || tx.status === 'void' || tx.activityId !== activityId) continue;
    if (tx.type === 'income') incomeTotal += Math.trunc(tx.amount);
    if (tx.type === 'expense') expenseTotal += Math.trunc(tx.amount);
  }

  const absorptionPercent =
    budgetTarget > 0 ? Math.round((expenseTotal / budgetTarget) * 100) : 0;

  return { incomeTotal, expenseTotal, absorptionPercent };
}

export function isPeriodLocked(monthKey: string, periodLocks: PeriodLock[]): boolean {
  return periodLocks.some((lock) => !lock.deletedAt && lock.monthKey === monthKey);
}

export function assertPeriodUnlocked(monthKey: string, periodLocks: PeriodLock[]): void {
  if (isPeriodLocked(monthKey, periodLocks)) {
    throw new Error(
      `Periode ${monthKey} sedang dikunci. Buka kunci periode terlebih dahulu untuk menambah, mengubah, atau membatalkan transaksi.`,
    );
  }
}

export interface CreateTransactionInput {
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number;
  fundId: string;
  accountId: string;
  toAccountId?: string | null;
  activityId?: string | null;
  category: string;
  picName: string;
  receiptNumber?: string;
  notes?: string;
  actorName?: string;
}

export async function createTransaction(input: CreateTransactionInput): Promise<Transaction> {
  const amount = assertIntegerRupiah(input.amount);
  if (amount <= 0) {
    throw new Error('Nominal transaksi harus lebih dari Rp 0.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Format tanggal transaksi tidak valid.');
  }
  if (input.type === 'transfer') {
    if (!input.toAccountId) {
      throw new Error('Akun tujuan wajib dipilih untuk mutasi antar-akun.');
    }
    if (input.toAccountId === input.accountId) {
      throw new Error('Akun asal dan akun tujuan tidak boleh sama.');
    }
  }

  const monthKey = input.date.slice(0, 7);
  const deviceId = await getLocalDeviceId();

  const tx: Transaction = {
    ...createSyncMetadata(deviceId),
    date: input.date,
    type: input.type,
    amount,
    fundId: input.fundId,
    accountId: input.accountId,
    toAccountId: input.type === 'transfer' ? input.toAccountId ?? null : null,
    activityId: input.activityId || null,
    category: input.category.trim() || (input.type === 'transfer' ? 'Mutasi Kas' : 'Umum'),
    picName: input.picName.trim() || 'Bendahara DKM',
    receiptNumber:
      input.receiptNumber?.trim() ||
      `MP-${input.date.replaceAll('-', '')}-${Math.floor(100 + Math.random() * 900)}`,
    notes: input.notes?.trim() || '',
    status: 'posted',
    voidReason: null,
    voidedAt: null,
  };

  await db.transaction('rw', [db.transactions, db.periodLocks, db.auditLogs], async () => {
    const locks = await db.periodLocks.where('monthKey').equals(monthKey).toArray();
    assertPeriodUnlocked(monthKey, locks);

    await db.transactions.add(tx);
    const log: AuditLog = {
      ...createSyncMetadata(deviceId),
      entityType: 'transaction',
      entityId: tx.id,
      action: 'create',
      actorName: input.actorName || tx.picName,
      summary: `Catat ${tx.type} ${tx.category} sebesar Rp ${tx.amount.toLocaleString('id-ID')} (${tx.receiptNumber}).`,
    };
    await db.auditLogs.add(log);
  });

  return tx;
}

export async function voidTransaction(
  transactionId: string,
  reason: string,
  actorName = 'Bendahara DKM',
): Promise<Transaction> {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new Error('Alasan pembatalan (void) wajib diisi.');
  }

  const deviceId = await getLocalDeviceId();

  return db.transaction('rw', [db.transactions, db.periodLocks, db.auditLogs], async () => {
    const existing = await db.transactions.get(transactionId);
    if (!existing || existing.deletedAt) {
      throw new Error('Transaksi tidak ditemukan.');
    }
    if (existing.status === 'void') {
      throw new Error('Transaksi ini sudah dibatalkan sebelumnya.');
    }

    const monthKey = existing.date.slice(0, 7);
    const locks = await db.periodLocks.where('monthKey').equals(monthKey).toArray();
    assertPeriodUnlocked(monthKey, locks);

    const updated: Transaction = {
      ...bumpSyncMetadata(existing, deviceId),
      status: 'void',
      voidReason: trimmedReason,
      voidedAt: nowUtcIso(),
    };

    await db.transactions.put(updated);
    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'transaction',
      entityId: updated.id,
      action: 'void',
      actorName,
      summary: `Batalkan (void) transaksi ${updated.receiptNumber} (Rp ${updated.amount.toLocaleString('id-ID')}): ${trimmedReason}`,
    });

    return updated;
  });
}

export async function togglePeriodLock(
  monthKey: string,
  actorName: string,
  notes?: string,
): Promise<{ locked: boolean }> {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    throw new Error('Format bulan harus YYYY-MM.');
  }

  const deviceId = await getLocalDeviceId();

  return db.transaction('rw', [db.periodLocks, db.auditLogs], async () => {
    const existingRows = await db.periodLocks.where('monthKey').equals(monthKey).toArray();
    const activeLock = existingRows.find((r) => !r.deletedAt);

    if (activeLock) {
      await db.periodLocks.put(markTombstone(activeLock, deviceId));
      await db.auditLogs.add({
        ...createSyncMetadata(deviceId),
        entityType: 'periodLock',
        entityId: activeLock.id,
        action: 'unlock_period',
        actorName,
        summary: `Buka kunci periode ${monthKey}${notes ? ` (${notes})` : ''}.`,
      });
      return { locked: false };
    }

    // If a tombstoned row exists for unique monthKey index, reactivate it; otherwise create new.
    const anyExisting = existingRows[0];
    const now = nowUtcIso();
    let lockId: string;

    if (anyExisting) {
      const reactivated: PeriodLock = {
        ...bumpSyncMetadata(anyExisting, deviceId),
        deletedAt: null,
        lockedAt: now,
        lockedBy: actorName,
        notes: notes?.trim() || 'Periode ditutup & diverifikasi',
      };
      await db.periodLocks.put(reactivated);
      lockId = reactivated.id;
    } else {
      const created: PeriodLock = {
        ...createSyncMetadata(deviceId),
        monthKey,
        lockedAt: now,
        lockedBy: actorName,
        notes: notes?.trim() || 'Periode ditutup & diverifikasi',
      };
      await db.periodLocks.add(created);
      lockId = created.id;
    }

    await db.auditLogs.add({
      ...createSyncMetadata(deviceId),
      entityType: 'periodLock',
      entityId: lockId,
      action: 'lock_period',
      actorName,
      summary: `Kunci periode ${monthKey}${notes ? ` (${notes})` : ''}.`,
    });

    return { locked: true };
  });
}
