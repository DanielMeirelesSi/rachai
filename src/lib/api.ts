import type { ExpenseInput, RoomPreview, RoomState, Session } from '../../shared/types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/rooms${path}`, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.');
  }
  if (response.status === 204) return null as T;

  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || data === null) {
    throw new ApiError(response.status, data?.error ?? 'Algo deu errado por aqui. Tente de novo.');
  }
  return data;
}

export const createRoom = (name: string, member: string) =>
  request<Session>('POST', '', undefined, { name, member });

export const previewRoom = (code: string) => request<RoomPreview>('GET', `/${code}/preview`);

export const joinRoom = (code: string, name: string) =>
  request<Session>('POST', `/${code}/members`, undefined, { name });

export interface PaymentInput {
  from: number;
  to: number;
  cents: number;
}

export function roomApi({ code, token }: Session) {
  const send = (method: string, path: string, body?: unknown) =>
    request<RoomState>(method, `/${code}${path}`, token, body);

  return {
    load: (version?: number) =>
      request<RoomState | null>('GET', `/${code}${version ? `?v=${version}` : ''}`, token),
    saveExpense: (input: ExpenseInput, id?: number) =>
      id ? send('PUT', `/expenses/${id}`, input) : send('POST', '/expenses', input),
    deleteExpense: (id: number) => send('DELETE', `/expenses/${id}`),
    pay: (input: PaymentInput) => send('POST', '/payments', input),
    undoPayment: (id: number) => send('DELETE', `/payments/${id}`),
    savePix: (pix: string) => send('PUT', '/me', { pix }),
    removeMember: (id: number) => send('DELETE', `/members/${id}`),
  };
}

export type RoomApi = ReturnType<typeof roomApi>;
