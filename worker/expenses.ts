import { Hono } from 'hono';
import { MAX_CENTS, splitEqual } from '../shared/money';
import type { ExpenseInput, Share } from '../shared/types';
import { type AppEnv, bumpVersion, fail, readBody, readId, readText, requireMember } from './http';
import { loadRoom } from './state';

const MAX_EXPENSES = 500;

function readCents(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > MAX_CENTS) {
    fail(400, 'Valor inválido.');
  }
  return value;
}

async function readExpense(
  db: D1Database,
  roomId: number,
  body: Record<string, unknown>,
): Promise<ExpenseInput> {
  const title = readText(body.title, 'o que foi comprado', 50);
  const cents = readCents(body.cents);
  if (cents === 0) fail(400, 'Digite o valor do item.');
  const paidBy = readId(body.paidBy);
  const custom = body.custom === true;

  const list = Array.isArray(body.shares) ? (body.shares as Partial<Share>[]) : [];
  if (list.length === 0) fail(400, 'Escolha pelo menos uma pessoa para dividir.');
  const informed = list.map((share) => ({
    memberId: readId(share?.memberId),
    cents: custom ? readCents(share?.cents) : 0,
  }));

  const ids = informed.map((share) => share.memberId).sort((a, b) => a - b);
  if (new Set(ids).size !== ids.length) fail(400, 'Dados inválidos.');

  const { results } = await db
    .prepare('SELECT id FROM members WHERE room_id = ?')
    .bind(roomId)
    .all<{ id: number }>();
  const members = new Set(results.map((row) => row.id));
  if (![paidBy, ...ids].every((id) => members.has(id))) {
    fail(409, 'Alguém dessa divisão não está mais na sala.');
  }

  // Na divisão igual a conta é refeita aqui, sem confiar no que veio do aparelho.
  const shares = custom ? informed : splitEqual(cents, ids);
  if (shares.reduce((sum, share) => sum + share.cents, 0) !== cents) {
    fail(400, 'A soma das partes não bate com o valor do item.');
  }
  return { title, cents, paidBy, custom, shares };
}

const insertShares = (db: D1Database, expenseId: string, shares: Share[], ...params: number[]) =>
  db
    .prepare(
      `INSERT INTO shares (expense_id, member_id, cents)
       SELECT ${expenseId}, json_extract(value, '$.memberId'), json_extract(value, '$.cents')
       FROM json_each(?)`,
    )
    .bind(...params, JSON.stringify(shares));

export const expenses = new Hono<AppEnv>()
  .post('/:code/expenses', requireMember, async (c) => {
    const db = c.env.DB;
    const { roomId } = c.get('member');
    const input = await readExpense(db, roomId, await readBody(c));

    const total = await db
      .prepare('SELECT COUNT(*) AS total FROM expenses WHERE room_id = ?')
      .bind(roomId)
      .first<number>('total');
    if ((total ?? 0) >= MAX_EXPENSES) fail(409, 'Esta sala chegou ao limite de itens.');

    await db.batch([
      db
        .prepare('INSERT INTO expenses (room_id, title, cents, paid_by, custom) VALUES (?, ?, ?, ?, ?)')
        .bind(roomId, input.title, input.cents, input.paidBy, Number(input.custom)),
      insertShares(db, 'last_insert_rowid()', input.shares),
      bumpVersion(db, roomId),
    ]);
    return c.json(await loadRoom(db, c.get('member')), 201);
  })

  .put('/:code/expenses/:id', requireMember, async (c) => {
    const db = c.env.DB;
    const { roomId } = c.get('member');
    const id = readId(c.req.param('id'));
    const input = await readExpense(db, roomId, await readBody(c));

    const exists = await db
      .prepare('SELECT 1 FROM expenses WHERE id = ? AND room_id = ?')
      .bind(id, roomId)
      .first();
    if (!exists) fail(404, 'Esse item foi excluído.');

    await db.batch([
      db
        .prepare('UPDATE expenses SET title = ?, cents = ?, paid_by = ?, custom = ? WHERE id = ?')
        .bind(input.title, input.cents, input.paidBy, Number(input.custom), id),
      db.prepare('DELETE FROM shares WHERE expense_id = ?').bind(id),
      insertShares(db, '?', input.shares, id),
      bumpVersion(db, roomId),
    ]);
    return c.json(await loadRoom(db, c.get('member')));
  })

  .delete('/:code/expenses/:id', requireMember, async (c) => {
    const db = c.env.DB;
    const { roomId } = c.get('member');
    await db.batch([
      db
        .prepare('DELETE FROM expenses WHERE id = ? AND room_id = ?')
        .bind(readId(c.req.param('id')), roomId),
      bumpVersion(db, roomId),
    ]);
    return c.json(await loadRoom(db, c.get('member')));
  });
