import { type FormEvent, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { formatMoney } from '../../shared/money';
import { TornBill } from '../components/TornBill';
import { pathFromText, roomPath } from '../lib/links';
import { savedRooms } from '../lib/storage';
import { toast } from '../lib/toast';

function PasteLink() {
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  if (!open) {
    return (
      <button type="button" className="link center" onClick={() => setOpen(true)}>
        Entrar com um link
      </button>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const path = pathFromText(text);
    if (path) navigate(path);
    else toast('Não achei uma sala nesse link.');
  };

  return (
    <form className="stack" onSubmit={submit}>
      <label>
        Cole o convite ou seu link pessoal
        <input
          className="input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          autoCapitalize="none"
          autoComplete="off"
          autoFocus
          required
        />
      </label>
      <button className="button outline">Entrar</button>
    </form>
  );
}

export function Home() {
  const rooms = savedRooms();
  return (
    <>
      <header className="top torn hero">
        <h1>Rachaí</h1>
        <p>Cada um lança o que comprou. O app diz quem paga quem.</p>
        <TornBill />
      </header>
      <main className="main">
        <Link href="/nova" className="button">Criar sala</Link>
        <PasteLink />
        {rooms.length > 0 && (
          <section>
            <h2 className="label">Suas salas neste aparelho</h2>
            <ul>
              {rooms.map(({ code, name, people, balance = 0 }) => (
                <li key={code}>
                  <Link href={roomPath(code)} className="row">
                    <span className="grow">
                      <b>{name ?? 'Sala'}</b>
                      {people && (
                        <span className="hint">{people === 1 ? '1 pessoa' : `${people} pessoas`}</span>
                      )}
                    </span>
                    {balance === 0 ? (
                      <span className="amount">Em dia</span>
                    ) : (
                      <span className={`amount ${balance < 0 ? 'owe' : 'get'}`}>
                        {formatMoney(balance)}
                        <small>{balance < 0 ? 'você deve' : 'você recebe'}</small>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
