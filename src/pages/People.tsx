import { type FormEvent, useState } from 'react';
import { balanceOf, formatMoney } from '../../shared/money';
import { parsePixKey } from '../../shared/pix';
import type { Member } from '../../shared/types';
import { Icon } from '../components/Icon';
import { Face } from '../components/Person';
import { Sheet } from '../components/Sheet';
import { personalLink } from '../lib/links';
import { personOf } from '../lib/people';
import { copyText } from '../lib/toast';
import { useRoom } from '../lib/useRoom';

function PixForm() {
  const { room, run, busy } = useRoom();
  const saved = personOf(room, room.me).pix ?? '';
  const [text, setText] = useState(saved);
  const key = parsePixKey(text);
  const changed = (key?.value ?? text.trim()) !== saved;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run((api) => api.savePix(text), text.trim() ? 'Chave salva' : 'Chave removida');
  };

  return (
    <form className="stack" onSubmit={submit}>
      <label>
        Sua chave Pix
        <input
          className="input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="CPF, celular, e-mail ou aleatória"
          maxLength={77}
          autoCapitalize="none"
          autoComplete="off"
        />
      </label>
      <p className="hint" aria-live="polite">
        {key
          ? `${key.kind}: ${key.value}. Confira se é isso mesmo.`
          : text.trim()
            ? 'Ainda não reconheci essa chave.'
            : 'Opcional. Todo mundo que está na sala consegue ver.'}
      </p>
      <button className="button outline" disabled={busy || !changed || (!!text.trim() && !key)}>
        Salvar chave
      </button>
    </form>
  );
}

export function People() {
  const { room, session, debts, run, busy } = useRoom();
  const [removing, setRemoving] = useState<Member | null>(null);

  const active = new Set([
    room.me,
    ...room.expenses.flatMap((e) => [e.paidBy, ...e.shares.map((share) => share.memberId)]),
    ...room.payments.flatMap((payment) => [payment.from, payment.to]),
  ]);

  const remove = async (member: Member) => {
    await run((api) => api.removeMember(member.id), `${member.name} saiu da sala`);
    setRemoving(null);
  };

  return (
    <>
      <ul>
        {room.members.map((member) => {
          const balance = balanceOf(member.id, debts);
          return (
            <li key={member.id} className="row">
              <Face id={member.id} />
              <span className="grow">
                <b>{member.id === room.me ? `${member.name} (você)` : member.name}</b>
                <span className="hint">{member.pix ? 'Pix cadastrado' : 'Sem Pix'}</span>
              </span>
              {active.has(member.id) ? (
                <span className={`amount ${balance < 0 ? 'owe' : balance > 0 ? 'get' : ''}`}>
                  {balance === 0 ? 'Em dia' : formatMoney(balance)}
                  {balance !== 0 && <small>{balance < 0 ? 'deve' : 'recebe'}</small>}
                </span>
              ) : (
                <button type="button" className="link" onClick={() => setRemoving(member)}>
                  Remover
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <PixForm />

      <section className="stack">
        <h2 className="label">Trocou de celular?</h2>
        <p className="hint">
          Guarde seu link pessoal para voltar como {personOf(room, room.me).name}. Quem tiver esse
          link entra no seu lugar, então não mande para ninguém.
        </p>
        <button
          type="button"
          className="button outline"
          onClick={() => void copyText(personalLink(session), 'Link pessoal copiado')}
        >
          <Icon name="copy" />Copiar meu link
        </button>
      </section>

      {removing && (
        <Sheet title={`Remover ${removing.name}?`} onClose={() => setRemoving(null)}>
          <p>{removing.name} ainda não tem itens. Se quiser voltar, é só abrir o convite de novo.</p>
          <button type="button" className="button" disabled={busy} onClick={() => void remove(removing)}>
            Remover da sala
          </button>
          <button type="button" className="button outline" onClick={() => setRemoving(null)}>
            Manter
          </button>
        </Sheet>
      )}
    </>
  );
}
