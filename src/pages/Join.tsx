import { type FormEvent, useEffect, useState } from 'react';
import type { RoomPreview, Session } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { ApiError, joinRoom, previewRoom } from '../lib/api';
import { toast } from '../lib/toast';
import { NotFound } from './NotFound';

interface Props {
  code: string;
  onJoin: (session: Session) => void;
}

const MAX_FACES = 7;

export function Join({ code, onJoin }: Props) {
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    previewRoom(code).then(
      (data) => active && setPreview(data),
      (cause: ApiError) => active && setError(cause.message),
    );
    return () => {
      active = false;
    };
  }, [code]);

  if (error) return <NotFound message={error} />;
  if (!preview) return <p className="loading" role="status">Abrindo a sala...</p>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      onJoin(await joinRoom(code, name));
    } catch (cause) {
      toast((cause as Error).message);
      setBusy(false);
    }
  };

  const { members } = preview;
  return (
    <>
      <header className="top torn invite">
        <p>{members[0] ? `${members[0]} te chamou para` : 'Te chamaram para'}</p>
        <h1>{preview.name}</h1>
        <div className="faces">
          {members.slice(0, MAX_FACES).map((member, i) => (
            <Avatar key={member} name={member} index={i} />
          ))}
        </div>
        <p>
          {members.length === 1 ? '1 pessoa já está na sala' : `${members.length} pessoas já estão na sala`}
        </p>
      </header>
      <form className="main" onSubmit={submit}>
        <label>
          Seu nome
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Como a galera te chama"
            maxLength={20}
            autoComplete="given-name"
            required
          />
        </label>
        <p className="hint">Só isso. Sem cadastro e sem senha.</p>
        <button className="button push-down" disabled={busy || !name.trim()}>
          {busy ? 'Entrando...' : 'Entrar na sala'}
        </button>
      </form>
    </>
  );
}
