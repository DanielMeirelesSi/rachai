import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Route, Switch, useLocation } from 'wouter';
import { balanceOf, formatMoney } from '../../shared/money';
import type { Session } from '../../shared/types';
import { Icon } from '../components/Icon';
import { InviteSheet } from '../components/InviteSheet';
import { Sheet } from '../components/Sheet';
import { readPersonalToken, roomPath } from '../lib/links';
import { findRoom, forgetRoom, saveRoom } from '../lib/storage';
import { toast } from '../lib/toast';
import { RoomContext, useRoom, useRoomLoader } from '../lib/useRoom';
import { ExpenseForm } from './ExpenseForm';
import { Expenses } from './Expenses';
import { Join } from './Join';
import { People } from './People';
import { Settle } from './Settle';

function RoomTabs() {
  const { room, debts } = useRoom();
  const [path] = useLocation();
  const base = roomPath(room.code);
  const [inviting, setInviting] = useState(() => history.state?.invite === true);

  const closeInvite = () => {
    setInviting(false);
    history.replaceState(null, '');
  };

  const total = room.expenses.reduce((sum, expense) => sum + expense.cents, 0);
  const balance = balanceOf(room.me, debts);

  return (
    <>
      <header className="top torn">
        <div className="bar">
          <Link href="/" className="icon-button" aria-label="Voltar"><Icon name="back" /></Link>
          <button type="button" className="pill" onClick={() => setInviting(true)}>Convidar</button>
        </div>
        <h1>{room.name}</h1>
        <dl className="summary">
          <div>
            <dt>Total da sala</dt>
            <dd>{formatMoney(total)}</dd>
          </div>
          <div>
            <dt>{balance < 0 ? 'Você deve' : balance > 0 ? 'Você recebe' : 'Seu saldo'}</dt>
            <dd>{balance === 0 ? 'Em dia' : formatMoney(balance)}</dd>
          </div>
        </dl>
      </header>
      <main className="main">
        <nav className="tabs" aria-label="Partes da sala">
          {[
            [base, 'Itens'],
            [`${base}/acerto`, 'Acerto'],
            [`${base}/galera`, 'Galera'],
          ].map(([href, label]) => (
            <Link key={href} href={href} replace aria-current={path === href ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <Switch>
          <Route path="/s/:code/acerto" component={Settle} />
          <Route path="/s/:code/galera" component={People} />
          <Route component={Expenses} />
        </Switch>
      </main>
      {path === base && (
        <div className="foot">
          <Link href={`${base}/novo`} className="button"><Icon name="plus" />Lançar item</Link>
        </div>
      )}
      {inviting && <InviteSheet onClose={closeInvite} />}
    </>
  );
}

function Room({ session, onKicked }: { session: Session; onKicked: () => void }) {
  const { room, error, debts, run, busy, refresh } = useRoomLoader(session, onKicked);
  const value = useMemo(
    () => (room ? { room, session, debts, run, busy } : null),
    [room, session, debts, run, busy],
  );

  if (!value) {
    return (
      <div className="loading" role="status">
        <p>{error ?? 'Abrindo a sala...'}</p>
        {error && (
          <button type="button" className="button outline" onClick={() => void refresh()}>
            Tentar de novo
          </button>
        )}
      </div>
    );
  }

  return (
    <RoomContext value={value}>
      <Switch>
        <Route path="/s/:code/novo"><ExpenseForm /></Route>
        <Route path="/s/:code/item/:id">
          {({ id }) => <ExpenseForm key={id} id={Number(id)} />}
        </Route>
        <Route><RoomTabs /></Route>
      </Switch>
    </RoomContext>
  );
}

export function RoomPage({ code }: { code: string }) {
  const [linkToken] = useState(() => readPersonalToken(location.hash));
  const [session, setSession] = useState<Session | null>(() => {
    const token = findRoom(code)?.token ?? linkToken;
    if (token && token === linkToken) saveRoom({ code, token });
    return token ? { code, token } : null;
  });
  const [switching, setSwitching] = useState(!!linkToken && session?.token !== linkToken);

  useEffect(() => {
    // Tira o token da barra de endereço para ele não ir junto se alguém copiar o link.
    if (location.hash) history.replaceState(history.state, '', location.pathname);

    // Colar um link pessoal com a sala já aberta muda só o #, sem recarregar a página.
    const reload = () => {
      if (readPersonalToken(location.hash)) location.reload();
    };
    window.addEventListener('hashchange', reload);
    return () => window.removeEventListener('hashchange', reload);
  }, []);

  const enter = (next: Session) => {
    saveRoom(next);
    setSession(next);
    setSwitching(false);
  };

  const kicked = useCallback(() => {
    forgetRoom(code);
    setSession(null);
    toast('Seu acesso a esta sala não vale mais. Entre de novo.');
  }, [code]);

  if (!session) return <Join code={code} onJoin={enter} />;
  return (
    <>
      <Room key={session.token} session={session} onKicked={kicked} />
      {switching && linkToken && (
        <Sheet title="Entrar como outra pessoa?" onClose={() => setSwitching(false)}>
          <p>
            Este é o link pessoal de alguém da sala. Se não é o seu, continue como está e avise
            quem mandou.
          </p>
          <button type="button" className="button" onClick={() => setSwitching(false)}>
            Continuar como estou
          </button>
          <button
            type="button"
            className="button outline"
            onClick={() => enter({ code, token: linkToken })}
          >
            Trocar
          </button>
        </Sheet>
      )}
    </>
  );
}
