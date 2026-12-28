import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import type { RoomState, Session } from '../shared/types';
import app from '../worker/index';

let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: D1Database }>>>;

beforeAll(async () => {
  proxy = await getPlatformProxy({ persist: false });
  const sql = readFileSync('migrations/0001_init.sql', 'utf8');
  const statements = sql.split(';').map((text) => text.trim()).filter(Boolean);
  await proxy.env.DB.batch(statements.map((text) => proxy.env.DB.prepare(text)));
}, 60_000);

afterAll(() => proxy.dispose());

async function call<T = RoomState>(method: string, path: string, token?: string, body?: unknown) {
  const response = await app.request(
    `/api/rooms${path}`,
    {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    proxy.env,
  );
  const data = response.status === 204 ? null : await response.json();
  return { status: response.status, data: data as T & { error?: string } };
}

async function createRoom(...friends: string[]) {
  const { data: owner } = await call<Session>('POST', '', undefined, { name: 'Churrasco', member: 'Leo' });
  const tokens = [owner.token];
  for (const name of friends) {
    const { data } = await call<Session>('POST', `/${owner.code}/members`, undefined, { name });
    tokens.push(data.token);
  }
  const { data: state } = await call('GET', `/${owner.code}`, owner.token);
  return { path: `/${owner.code}`, tokens, ids: state.members.map((member) => member.id), state };
}

describe('salas', () => {
  it('cria a sala, convida e mostra todo mundo', async () => {
    const { state, path } = await createRoom('Bia', 'Rafa');
    expect(state.name).toBe('Churrasco');
    expect(state.members.map((member) => member.name)).toEqual(['Leo', 'Bia', 'Rafa']);

    const preview = await call('GET', `${path}/preview`);
    expect(preview.data).toEqual({ name: 'Churrasco', members: ['Leo', 'Bia', 'Rafa'] });
  });

  it('recusa nome repetido, mesmo com acento ou maiúscula', async () => {
    const { path } = await createRoom('João');
    expect((await call('POST', `${path}/members`, undefined, { name: ' JOAO ' })).status).toBe(409);
  });

  it('só mostra os dados para quem está na sala', async () => {
    const room = await createRoom();
    const other = await createRoom();
    expect((await call('GET', room.path)).status).toBe(401);
    expect((await call('GET', room.path, other.tokens[0])).status).toBe(401);
  });

  it('responde 204 quando nada mudou', async () => {
    const { path, tokens, state } = await createRoom();
    expect((await call('GET', `${path}?v=${state.version}`, tokens[0])).status).toBe(204);
  });

  it('guarda a chave Pix já no formato do banco', async () => {
    const { path, tokens } = await createRoom();
    const saved = await call('PUT', `${path}/me`, tokens[0], { pix: '(31) 98888-7777' });
    expect(saved.data.members[0].pix).toBe('+5531988887777');
    expect((await call('PUT', `${path}/me`, tokens[0], { pix: 'nada a ver' })).status).toBe(400);
  });

  it('remove quem entrou por engano', async () => {
    const { path, tokens, ids } = await createRoom('Bia');
    const { data } = await call('DELETE', `${path}/members/${ids[1]}`, tokens[0]);
    expect(data.members).toHaveLength(1);
    expect((await call('GET', path, tokens[1])).status).toBe(401);
  });
});

const item = (paidBy: number, cents: number, ids: number[]) => ({
  title: 'Picanha',
  cents,
  paidBy,
  custom: false,
  shares: ids.map((memberId) => ({ memberId, cents: 0 })),
});

describe('itens', () => {
  it('lança, edita e exclui', async () => {
    const { path, tokens, ids } = await createRoom('Bia', 'Rafa');
    const created = await call('POST', `${path}/expenses`, tokens[1], item(ids[1], 10000, ids));
    expect(created.status).toBe(201);
    const [expense] = created.data.expenses;
    expect(expense.shares.map((share) => share.cents)).toEqual([3334, 3333, 3333]);

    const edited = await call('PUT', `${path}/expenses/${expense.id}`, tokens[0], {
      ...item(ids[0], 5000, []),
      custom: true,
      shares: [
        { memberId: ids[1], cents: 4000 },
        { memberId: ids[2], cents: 1000 },
      ],
    });
    expect(edited.data.expenses[0]).toMatchObject({ cents: 5000, paidBy: ids[0], custom: true });
    expect(edited.data.expenses[0].shares).toHaveLength(2);

    const removed = await call('DELETE', `${path}/expenses/${expense.id}`, tokens[0]);
    expect(removed.data.expenses).toEqual([]);
  });

  it('recusa soma errada e gente de outra sala', async () => {
    const { path, tokens, ids } = await createRoom('Bia');
    const other = await createRoom();
    const wrongSum = { ...item(ids[0], 5000, []), custom: true, shares: [{ memberId: ids[1], cents: 4999 }] };
    expect((await call('POST', `${path}/expenses`, tokens[0], wrongSum)).status).toBe(400);
    const stranger = item(ids[0], 5000, [other.ids[0]]);
    expect((await call('POST', `${path}/expenses`, tokens[0], stranger)).status).toBe(409);
  });

  it('não mexe em item de outra sala', async () => {
    const room = await createRoom();
    const other = await createRoom();
    const { data } = await call('POST', `${room.path}/expenses`, room.tokens[0], item(room.ids[0], 100, room.ids));
    const target = `${other.path}/expenses/${data.expenses[0].id}`;
    expect((await call('PUT', target, other.tokens[0], item(other.ids[0], 1, other.ids))).status).toBe(404);
    await call('DELETE', target, other.tokens[0]);
    expect((await call('GET', room.path, room.tokens[0])).data.expenses).toHaveLength(1);
  });

  it('não remove quem já tem item', async () => {
    const { path, tokens, ids } = await createRoom('Bia');
    await call('POST', `${path}/expenses`, tokens[0], item(ids[0], 1000, ids));
    expect((await call('DELETE', `${path}/members/${ids[1]}`, tokens[0])).status).toBe(409);
  });
});

describe('pagamentos', () => {
  async function roomWithDebt() {
    const room = await createRoom('Bia', 'Rafa');
    const [leo, bia] = room.ids;
    await call('POST', `${room.path}/expenses`, room.tokens[0], item(leo, 9000, room.ids));
    return { ...room, payment: { from: bia, to: leo, cents: 3000 } };
  }

  it('marca como pago e desfaz', async () => {
    const { path, tokens, payment } = await roomWithDebt();
    const paid = await call('POST', `${path}/payments`, tokens[1], payment);
    expect(paid.data.payments).toMatchObject([payment]);
    const undone = await call('DELETE', `${path}/payments/${paid.data.payments[0].id}`, tokens[0]);
    expect(undone.data.payments).toEqual([]);
  });

  it('registra uma vez só com toques simultâneos', async () => {
    const { path, tokens, payment } = await roomWithDebt();
    const results = await Promise.all(
      [1, 2, 3].map(() => call('POST', `${path}/payments`, tokens[1], payment)),
    );
    expect(results.map((result) => result.status).sort()).toEqual([201, 409, 409]);
    expect((await call('GET', path, tokens[0])).data.payments).toHaveLength(1);
  });

  it('recusa valor desatualizado e gente de fora do acerto', async () => {
    const { path, tokens, payment } = await roomWithDebt();
    expect((await call('POST', `${path}/payments`, tokens[1], { ...payment, cents: 2000 })).status).toBe(409);
    expect((await call('POST', `${path}/payments`, tokens[2], payment)).status).toBe(400);

    const paid = await call('POST', `${path}/payments`, tokens[1], payment);
    await call('DELETE', `${path}/payments/${paid.data.payments[0].id}`, tokens[2]);
    expect((await call('GET', path, tokens[0])).data.payments).toHaveLength(1);
  });
});
