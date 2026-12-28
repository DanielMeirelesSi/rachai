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
