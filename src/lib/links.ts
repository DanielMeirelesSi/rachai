import type { Session } from '../../shared/types';

export const roomPath = (code: string) => `/s/${code}`;

export const inviteLink = (code: string) => `${location.origin}${roomPath(code)}`;

/** O token vai depois do #, parte do endereço que o navegador nunca envia ao servidor. */
export const personalLink = ({ code, token }: Session) => `${inviteLink(code)}#eu=${token}`;

export const readPersonalToken = (hash: string) => hash.match(/^#eu=([0-9a-z]{28})$/)?.[1];

/** Aceita o link inteiro ou só o código e devolve o caminho dentro do app. */
export function pathFromText(text: string): string | null {
  const code = text.toLowerCase().match(/[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}/)?.[0];
  if (!code) return null;
  return roomPath(code) + (text.trim().match(/#eu=[0-9a-z]{28}$/)?.[0] ?? '');
}

export const whatsappLink = (code: string, roomName: string) =>
  `https://wa.me/?text=${encodeURIComponent(
    `Bora rachar a conta de "${roomName}"? Entra na sala: ${inviteLink(code)}`,
  )}`;
