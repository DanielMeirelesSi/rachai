import { Hono } from 'hono';
import { computeDebts } from '../shared/money';
import { type AppEnv, fail, readBody, readId, requireMember } from './http';
import { loadRoom } from './state';

export const payments = new Hono<AppEnv>()
  .post('/:code/payments', requireMember, async (c) => {
    const db = c.env.DB;
    const member = c.get('member');
    const body = await readBody(c);
    const from = readId(body.from);
    const to = readId(body.to);
    if (member.id !== from && member.id !== to) {
      fail(400, 'Só quem paga ou quem recebe pode marcar.');
    }

    const room = await loadRoom(db, member);
    const debt = computeDebts(room.expenses, room.payments).find((d) => d.from === from && d.to === to);
    if (!debt || debt.cents !== body.cents) {
      fail(409, 'O valor mudou enquanto você estava aqui. Confira de novo.');
    }

    // Só grava se a sala continua na versão que foi conferida acima.
    // Isso impede que dois toques seguidos registrem o mesmo pagamento duas vezes.
    const [inserted] = await db.batch([
      db
        .prepare(
          `INSERT INTO payments (room_id, from_id, to_id, cents)
           SELECT id, ?, ?, ? FROM rooms WHERE id = ? AND version = ?`,
        )
        .bind(from, to, debt.cents, member.roomId, room.version),
      db
        .prepare('UPDATE rooms SET version = version + 1 WHERE id = ? AND version = ?')
        .bind(member.roomId, room.version),
    ]);
    if (inserted.meta.changes === 0) {
      fail(409, 'O valor mudou enquanto você estava aqui. Confira de novo.');
    }
    return c.json(await loadRoom(db, member), 201);
  })

  .delete('/:code/payments/:id', requireMember, async (c) => {
    const db = c.env.DB;
    const member = c.get('member');
    const id = readId(c.req.param('id'));
    await db.batch([
      db
        .prepare('DELETE FROM payments WHERE id = ? AND room_id = ? AND ? IN (from_id, to_id)')
        .bind(id, member.roomId, member.id),
      db.prepare('UPDATE rooms SET version = version + 1 WHERE id = ?').bind(member.roomId),
    ]);
    return c.json(await loadRoom(db, member));
  });
