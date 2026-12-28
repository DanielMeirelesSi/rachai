import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { balanceOf, computeDebts, type Debt } from '../../shared/money';
import type { RoomState, Session } from '../../shared/types';
import { ApiError, type RoomApi, roomApi } from './api';
import { saveRoom } from './storage';
import { toast } from './toast';

const POLL_MS = 5000;

export interface RoomContextValue {
  room: RoomState;
  session: Session;
  debts: Debt[];
  /** Executa uma mudança, atualiza a tela e avisa. Devolve se deu certo. */
  run: (action: (api: RoomApi) => Promise<RoomState>, done?: string) => Promise<boolean>;
  busy: boolean;
}

export const RoomContext = createContext<RoomContextValue | null>(null);

export function useRoom(): RoomContextValue {
  const value = useContext(RoomContext);
  if (!value) throw new Error('useRoom precisa estar dentro de uma sala');
  return value;
}

/** Carrega a sala e a mantém em dia enquanto a tela está visível. */
export function useRoomLoader(session: Session, onKicked: () => void) {
  const api = useMemo(() => roomApi(session), [session]);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const running = useRef(false);

  const accept = useCallback((next: RoomState | null) => {
    setError(null);
    // Uma resposta atrasada não pode passar por cima de uma mais nova.
    if (!next || next.version < version.current) return;
    version.current = next.version;
    setRoom(next);
  }, []);

  const refresh = useCallback(async () => {
    try {
      accept(await api.load(version.current || undefined));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onKicked();
      else setError((cause as Error).message);
    }
  }, [api, accept, onKicked]);

  useEffect(() => {
    void refresh();
    const tick = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  const debts = useMemo(() => (room ? computeDebts(room.expenses, room.payments) : []), [room]);

  useEffect(() => {
    if (!room) return;
    document.title = `${room.name} · Rachaí`;
    saveRoom({
      ...session,
      name: room.name,
      people: room.members.length,
      balance: balanceOf(room.me, debts),
    });
    return () => {
      document.title = 'Rachaí';
    };
  }, [room, debts, session]);

  const run = useCallback<RoomContextValue['run']>(
    async (action, done) => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      try {
        accept(await action(api));
        if (done) toast(done);
        return true;
      } catch (cause) {
        toast((cause as Error).message);
        void refresh();
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [api, accept, refresh],
  );

  return { room, error, debts, run, busy, refresh };
}
