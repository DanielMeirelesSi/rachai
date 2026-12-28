import { type FormEvent, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Icon } from '../components/Icon';
import { createRoom } from '../lib/api';
import { roomPath } from '../lib/links';
import { saveRoom } from '../lib/storage';
import { toast } from '../lib/toast';

export function NewRoom() {
  const [, navigate] = useLocation();
  const [name, setName] = useState('');
  const [member, setMember] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const session = await createRoom(name, member);
      saveRoom({ ...session, name, people: 1 });
      navigate(roomPath(session.code), { replace: true, state: { invite: true } });
    } catch (error) {
      toast((error as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <header className="top torn">
        <div className="bar">
          <Link href="/" className="icon-button" aria-label="Voltar"><Icon name="back" /></Link>
        </div>
        <h1>Qual é o rolê?</h1>
      </header>
      <form className="main" onSubmit={submit}>
        <label>
          Nome da sala
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Churrasco de fim de ano"
            maxLength={40}
            autoComplete="off"
            required
          />
        </label>
        <label>
          Seu nome
          <input
            className="input"
            value={member}
            onChange={(event) => setMember(event.target.value)}
            placeholder="Como a galera te chama"
            maxLength={20}
            autoComplete="given-name"
            required
          />
        </label>
        <p className="hint">Sem cadastro e sem senha. Este aparelho fica reconhecido na sala.</p>
        <button className="button push-down" disabled={busy || !name.trim() || !member.trim()}>
          {busy ? 'Criando...' : 'Criar e convidar'}
        </button>
      </form>
    </>
  );
}
