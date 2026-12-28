import { describe, expect, it } from 'vitest';
import { balanceOf, computeDebts, formatMoney, parseCents, splitEqual } from '../shared/money';

const expense = (paidBy: number, cents: number, ids: number[]) => ({
  paidBy,
  shares: splitEqual(cents, ids),
});

describe('splitEqual', () => {
  it('divide sem perder nenhum centavo', () => {
    expect(splitEqual(10000, [1, 2, 3]).map((s) => s.cents)).toEqual([3334, 3333, 3333]);
  });

  it('sempre soma o valor original', () => {
    for (const cents of [1, 7, 99, 1001, 12345, 99_999_999]) {
      for (let people = 1; people <= 13; people++) {
        const shares = splitEqual(cents, Array.from({ length: people }, (_, i) => i));
        expect(shares.reduce((sum, s) => sum + s.cents, 0)).toBe(cents);
      }
    }
  });
});

describe('computeDebts', () => {
  it('cobra a parte de cada um para quem pagou', () => {
    expect(computeDebts([expense(1, 9000, [1, 2, 3])], [])).toEqual([
      { from: 2, to: 1, cents: 3000 },
      { from: 3, to: 1, cents: 3000 },
    ]);
  });

  it('desconta o que um deve para o outro', () => {
    const debts = computeDebts([expense(1, 10000, [1, 2]), expense(2, 4000, [1, 2])], []);
    expect(debts).toEqual([{ from: 2, to: 1, cents: 3000 }]);
  });

  it('cobra tudo quando quem pagou não entra na divisão', () => {
    expect(computeDebts([expense(1, 5000, [2])], [])).toEqual([{ from: 2, to: 1, cents: 5000 }]);
  });

  it('não repassa a dívida para quem não comprou', () => {
    const debts = computeDebts([expense(1, 1000, [2]), expense(2, 1000, [3])], []);
    expect(debts).toHaveLength(2);
    expect(debts).not.toContainEqual({ from: 3, to: 1, cents: 1000 });
  });

  it('some com a dívida depois do pagamento', () => {
    expect(
      computeDebts([expense(1, 9000, [1, 2])], [{ from: 2, to: 1, cents: 4500 }]),
    ).toEqual([]);
  });

  it('inverte a dívida quando o item diminui depois de pago', () => {
    expect(
      computeDebts([expense(1, 6000, [1, 2])], [{ from: 2, to: 1, cents: 4500 }]),
    ).toEqual([{ from: 1, to: 2, cents: 1500 }]);
  });

  it('fecha em zero somando o saldo de todo mundo', () => {
    const debts = computeDebts(
      [expense(1, 35001, [1, 2, 3, 4]), expense(2, 13207, [1, 2, 4]), expense(3, 2999, [4])],
      [{ from: 4, to: 1, cents: 1234 }],
    );
    expect([1, 2, 3, 4].reduce((sum, id) => sum + balanceOf(id, debts), 0)).toBe(0);
  });
});

describe('valores na tela', () => {
  it('formata e lê em reais', () => {
    expect(formatMoney(123456)).toBe('R$\u00a01.234,56');
    expect(parseCents('1.234,56')).toBe(123456);
    expect(parseCents('')).toBe(0);
  });
});
