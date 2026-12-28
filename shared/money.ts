import type { Expense, Payment, Share } from './types';

export const MAX_CENTS = 99_999_999;

export interface Debt {
  from: number;
  to: number;
  cents: number;
}

/** Divide em centavos inteiros. A sobra vai de um em um para os primeiros da lista. */
export function splitEqual(cents: number, memberIds: number[]): Share[] {
  if (memberIds.length === 0) return [];
  const base = Math.floor(cents / memberIds.length);
  const rest = cents % memberIds.length;
  return memberIds.map((memberId, i) => ({ memberId, cents: base + (i < rest ? 1 : 0) }));
}

/** Quem deve para quem comprou, já descontando o que existe no sentido contrário. */
export function computeDebts(
  expenses: Pick<Expense, 'paidBy' | 'shares'>[],
  payments: Pick<Payment, 'from' | 'to' | 'cents'>[],
): Debt[] {
  const pairs = new Map<string, Debt>();

  const add = (from: number, to: number, cents: number) => {
    if (from === to) return;
    const [a, b, signed] = from < to ? [from, to, cents] : [to, from, -cents];
    const key = `${a}:${b}`;
    const pair = pairs.get(key) ?? { from: a, to: b, cents: 0 };
    pair.cents += signed;
    pairs.set(key, pair);
  };

  for (const expense of expenses) {
    for (const share of expense.shares) add(share.memberId, expense.paidBy, share.cents);
  }
  for (const payment of payments) add(payment.to, payment.from, payment.cents);

  return [...pairs.values()]
    .filter((pair) => pair.cents !== 0)
    .map((pair) =>
      pair.cents > 0 ? pair : { from: pair.to, to: pair.from, cents: -pair.cents },
    );
}

/** Positivo quando a pessoa tem a receber, negativo quando deve. */
export function balanceOf(memberId: number, debts: Debt[]): number {
  return debts.reduce((sum, debt) => {
    if (debt.to === memberId) return sum + debt.cents;
    if (debt.from === memberId) return sum - debt.cents;
    return sum;
  }, 0);
}

export function formatNumber(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatMoney(cents: number): string {
  return `R$\u00a0${formatNumber(Math.abs(cents))}`;
}

/** Lê o campo de valor como nos apps de banco: cada dígito entra pela direita. */
export function parseCents(text: string): number {
  return Math.min(Number(text.replace(/\D/g, '')) || 0, MAX_CENTS);
}
