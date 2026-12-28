import { Hono } from 'hono';
import { parsePixKey } from '../shared/pix';
import type { RoomPreview, Session } from '../shared/types';
import { hashToken, newRoomCode, newToken } from './codes';
import { type AppEnv, bumpVersion, fail, readBody, readId, readText, requireMember } from './http';
import { loadRoom } from './state';

const MAX_MEMBERS = 50;

const nameKey = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const rooms = new Hono<AppEnv>()
  .post('/', async (c) => {
    const body = await readBody(c);
    const roomName = readText(body.name, 'o nome da sala', 40);
    const memberName = readText(body.member, 'seu nome', 20);
    const session: Session = { code: newRoomCode(), token: newToken() };

    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO rooms (code, name) VALUES (?, ?)').bind(session.code, roomName),
      c.env.DB.prepare(
        `INSERT INTO members (room_id, name, name_key, token_hash)
         SELECT id, ?, ?, ? FROM rooms WHERE code = ?`,
      ).bind(memberName, nameKey(memberName), await hashToken(session.token), session.code),
    ]);
    return c.json(session, 201);
  })

  .get('/:code/preview', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT r.name AS room, m.name AS member
       FROM rooms r LEFT JOIN members m ON m.room_id = r.id
       WHERE r.code = ? ORDER BY m.id`,
    )
      .bind(c.req.param('code'))
      .all<{ room: string; member: string | null }>();
    if (!results[0]) fail(404, 'Sala não encontrada. Confira o link.');

    return c.json<RoomPreview>({
      name: results[0].room,
      members: results.flatMap((row) => row.member ?? []),
    });
  })

  .post('/:code/members', async (c) => {
    const name = readText((await readBody(c)).name, 'seu nome', 20);
    const room = await c.env.DB.prepare(
      `SELECT id, (SELECT COUNT(*) FROM members WHERE room_id = rooms.id) AS total
       FROM rooms WHERE code = ?`,
    )
      .bind(c.req.param('code'))
      .first<{ id: number; total: number }>();
    if (!room) fail(404, 'Sala não encontrada. Confira o link.');
    if (room.total >= MAX_MEMBERS) fail(409, 'Esta sala já está cheia.');

    const session: Session = { code: c.req.param('code'), token: newToken() };
    try {
      await c.env.DB.batch([
        c.env.DB.prepare(
          'INSERT INTO members (room_id, name, name_key, token_hash) VALUES (?, ?, ?, ?)',
        ).bind(room.id, name, nameKey(name), await hashToken(session.token)),
        bumpVersion(c.env.DB, room.id),
      ]);
    } catch (error) {
      if (!String(error).includes('UNIQUE')) throw error;
      fail(409, `Já tem ${name} na sala. Se é você em outro celular, abra seu link pessoal. Se não, use outro nome.`);
    }
    return c.json(session, 201);
  })

  .get('/:code', requireMember, async (c) => {
    const member = c.get('member');
    if (Number(c.req.query('v')) === member.version) return c.body(null, 204);
    return c.json(await loadRoom(c.env.DB, member));
  })

  .put('/:code/me', requireMember, async (c) => {
    const { pix } = await readBody(c);
    const text = typeof pix === 'string' ? pix.trim() : '';
    const key = text ? parsePixKey(text) : null;
    if (text && !key) fail(400, 'Não reconheci essa chave Pix. Confira e tente de novo.');

    const { id, roomId } = c.get('member');
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE members SET pix_key = ? WHERE id = ?').bind(key?.value ?? null, id),
      bumpVersion(c.env.DB, roomId),
    ]);
    return c.json(await loadRoom(c.env.DB, c.get('member')));
  })

  .delete('/:code/members/:id', requireMember, async (c) => {
    const { roomId } = c.get('member');
    try {
      await c.env.DB.batch([
        c.env.DB.prepare('DELETE FROM members WHERE id = ? AND room_id = ?').bind(
          readId(c.req.param('id')),
          roomId,
        ),
        bumpVersion(c.env.DB, roomId),
      ]);
    } catch (error) {
      if (!String(error).includes('FOREIGN KEY')) throw error;
      fail(409, 'Essa pessoa já tem itens ou pagamentos na sala.');
    }
    return c.json(await loadRoom(c.env.DB, c.get('member')));
  });
