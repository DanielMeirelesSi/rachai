import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import { hashToken } from './codes';

export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
}

export interface CurrentMember {
  id: number;
  roomId: number;
  version: number;
}

export type AppEnv = { Bindings: Bindings; Variables: { member: CurrentMember } };

export function fail(status: 400 | 401 | 404 | 409, message: string): never {
  throw new HTTPException(status, { message });
}

export async function readBody(c: Context): Promise<Record<string, unknown>> {
  const body: unknown = await c.req.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    fail(400, 'Dados inválidos.');
  }
  return body as Record<string, unknown>;
}

export function readText(value: unknown, label: string, max: number): string {
  const text = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!text) fail(400, `Preencha ${label}.`);
  if (text.length > max) fail(400, `Use até ${max} caracteres em ${label}.`);
  return text;
}

export function readId(value: unknown): number {
  const id = typeof value === 'string' ? Number(value) : value;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) fail(400, 'Dados inválidos.');
  return id;
}

export const bumpVersion = (db: D1Database, roomId: number) =>
  db.prepare('UPDATE rooms SET version = version + 1 WHERE id = ?').bind(roomId);

/** Identifica a pessoa pelo token guardado no aparelho dela. */
export const requireMember = createMiddleware<AppEnv>(async (c, next) => {
  const token = c.req.header('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) fail(401, 'Entre na sala para continuar.');

  const member = await c.env.DB.prepare(
    `SELECT m.id, m.room_id AS roomId, r.version
     FROM members m JOIN rooms r ON r.id = m.room_id
     WHERE m.token_hash = ? AND r.code = ?`,
  )
    .bind(await hashToken(token), c.req.param('code') ?? '')
    .first<CurrentMember>();
  if (!member) fail(401, 'Entre na sala para continuar.');

  c.set('member', member);
  await next();
});
