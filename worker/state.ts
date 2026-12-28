import type { Expense, Member, Payment, RoomState, Share } from '../shared/types';
import type { CurrentMember } from './http';

type ExpenseRow = Omit<Expense, 'custom' | 'shares'> & { custom: number };
type ShareRow = Share & { expenseId: number };

/** Lê a sala inteira em uma transação, para os valores nunca virem de momentos diferentes. */
export async function loadRoom(
  db: D1Database,
  { id: me, roomId }: Pick<CurrentMember, 'id' | 'roomId'>,
): Promise<RoomState> {
  const [room, members, expenses, shares, payments] = await db.batch<unknown>([
    db.prepare('SELECT code, name, version FROM rooms WHERE id = ?').bind(roomId),
    db.prepare('SELECT id, name, pix_key AS pix FROM members WHERE room_id = ? ORDER BY id').bind(roomId),
    db
      .prepare(
        'SELECT id, title, cents, paid_by AS paidBy, custom FROM expenses WHERE room_id = ? ORDER BY id DESC',
      )
      .bind(roomId),
    db
      .prepare(
        `SELECT s.expense_id AS expenseId, s.member_id AS memberId, s.cents
         FROM shares s JOIN expenses e ON e.id = s.expense_id
         WHERE e.room_id = ? ORDER BY s.member_id`,
      )
      .bind(roomId),
    db
      .prepare(
        'SELECT id, from_id AS "from", to_id AS "to", cents FROM payments WHERE room_id = ? ORDER BY id DESC',
      )
      .bind(roomId),
  ]);

  const sharesByExpense = Map.groupBy(shares.results as ShareRow[], (row) => row.expenseId);
  const { code, name, version } = room.results[0] as Pick<RoomState, 'code' | 'name' | 'version'>;

  return {
    code,
    name,
    version,
    me,
    members: members.results as Member[],
    expenses: (expenses.results as ExpenseRow[]).map((row) => ({
      ...row,
      custom: row.custom === 1,
      shares: (sharesByExpense.get(row.id) ?? []).map(({ memberId, cents }) => ({ memberId, cents })),
    })),
    payments: payments.results as Payment[],
  };
}
