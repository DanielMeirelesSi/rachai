import type { Session } from '../../shared/types';

export interface SavedRoom extends Session {
  name?: string;
  people?: number;
  balance?: number;
}

const KEY = 'rachai:salas';

// Cobre navegadores que bloqueiam o localStorage: a sala ainda funciona até fechar a aba.
let memory: SavedRoom[] = [];

export function savedRooms(): SavedRoom[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(value) ? (value as SavedRoom[]) : memory;
  } catch {
    return memory;
  }
}

function write(rooms: SavedRoom[]) {
  memory = rooms;
  try {
    localStorage.setItem(KEY, JSON.stringify(rooms));
  } catch {
    // Segue só com a cópia em memória.
  }
}

export const findRoom = (code: string) => savedRooms().find((room) => room.code === code);

/** Salva a sala no aparelho e a coloca no topo da lista. */
export function saveRoom(room: SavedRoom) {
  const previous = findRoom(room.code);
  write([{ ...previous, ...room }, ...savedRooms().filter((item) => item.code !== room.code)]);
}

export function forgetRoom(code: string) {
  write(savedRooms().filter((room) => room.code !== code));
}
