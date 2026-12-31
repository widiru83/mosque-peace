import { describe, expect, it } from 'vitest';
import {
  applyConflictResolutions,
  mergeEntityCollections,
} from '../mergeEngine';
import {
  generateRecoveryCode,
  hashSecretWithSalt,
  isValidSixDigitPin,
} from '../../security/pinLockService';
import type { Transaction } from '../../types/domain';

function makeTx(
  id: string,
  updatedAt: string,
  amount: number,
  deletedAt: string | null = null,
  revision = 1,
): Transaction {
  return {
    id,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt,
    deviceId: 'dev-1',
    revision,
    deletedAt,
    date: '2026-12-15',
    type: 'income',
    amount,
    fundId: 'f1',
    accountId: 'a1',
    category: 'Infaq',
    picName: 'Bendahara',
    receiptNumber: `MP-${id}`,
    status: 'posted',
  };
}

describe('Gate Verifikasi Tahap 4 — Merge Engine & PIN Security', () => {
  const lastSync = '2026-12-10T00:00:00.000Z';

  it('menangani penambahan baru dari remote dan lokal tanpa konflik', () => {
    const local = [makeTx('local-new', '2026-12-11T00:00:00.000Z', 100_000)];
    const remote = [makeTx('remote-new', '2026-12-11T00:00:00.000Z', 200_000)];

    const res = mergeEntityCollections('transactions', local, remote, lastSync);
    expect(res.conflicts).toHaveLength(0);
    expect(res.toInsertOrUpdateLocal.map((r) => r.id)).toEqual(['remote-new']);
    expect(res.toPushRemoteCount).toBe(1);
    expect(res.merged).toHaveLength(2);
  });

  it('mempropagasi update lebih baru dan tombstone deletedAt saat hanya satu sisi berubah', () => {
    const local = [
      makeTx('t1', '2026-12-05T00:00:00.000Z', 100_000, null, 1),
      makeTx('t2', '2026-12-12T00:00:00.000Z', 300_000, '2026-12-12T00:00:00.000Z', 2),
    ];
    const remote = [
      makeTx('t1', '2026-12-12T00:00:00.000Z', 150_000, null, 2), // remote updated
      makeTx('t2', '2026-12-05T00:00:00.000Z', 300_000, null, 1), // local tombstoned
    ];

    const res = mergeEntityCollections('transactions', local, remote, lastSync);
    expect(res.conflicts).toHaveLength(0);
    expect(res.toInsertOrUpdateLocal.map((r) => r.id)).toEqual(['t1']);

    const mergedT1 = res.merged.find((r) => r.id === 't1');
    const mergedT2 = res.merged.find((r) => r.id === 't2');
    expect(mergedT1?.amount).toBe(150_000);
    expect(mergedT2?.deletedAt).toBe('2026-12-12T00:00:00.000Z');
  });

  it('mendeteksi konflik dua sisi dan menerapkan resolusi pilihan pengguna', () => {
    const local = [makeTx('t-conflict', '2026-12-12T01:00:00.000Z', 500_000, null, 2)];
    const remote = [makeTx('t-conflict', '2026-12-12T02:00:00.000Z', 750_000, null, 2)];

    const res = mergeEntityCollections('transactions', local, remote, lastSync);
    expect(res.conflicts).toHaveLength(1);
    expect(res.conflicts[0].id).toBe('t-conflict');

    const resolvedRemote = applyConflictResolutions(res.merged, res.conflicts, {
      't-conflict': 'remote',
    });
    expect(resolvedRemote.resolvedRecords[0].amount).toBe(750_000);
    expect(resolvedRemote.updatedLocalRecords).toHaveLength(1);
  });

  it('memvalidasi PIN 6 digit, hashing SHA-256 + salt, dan format Recovery Code', async () => {
    expect(isValidSixDigitPin('123456')).toBe(true);
    expect(isValidSixDigitPin('12345')).toBe(false);
    expect(isValidSixDigitPin('12ab56')).toBe(false);

    const code = generateRecoveryCode();
    expect(code).toMatch(/^MP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    const h1 = await hashSecretWithSalt('123456', 'saltA');
    const h2 = await hashSecretWithSalt('123456', 'saltB');
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(h2);
  });
});
