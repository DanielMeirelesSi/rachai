import { type FormEvent, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { formatMoney, formatNumber, parseCents, splitEqual } from '../../shared/money';
import type { Expense, Share } from '../../shared/types';
import { Icon } from '../components/Icon';
import { Face, PersonChip } from '../components/Person';
import { Sheet } from '../components/Sheet';
import { roomPath } from '../lib/links';
import { personOf } from '../lib/people';
import { useRoom } from '../lib/useRoom';
import { NotFound } from './NotFound';

type Amounts = Record<number, number>;

const toAmounts = (shares: Share[]): Amounts =>
  Object.fromEntries(shares.map((share) => [share.memberId, share.cents]));

function describeEqual(cents: number, ids: number[]): string {
  if (cents === 0) return 'Digite o valor para ver a parte de cada um.';
  const parts = splitEqual(cents, ids).map((share) => share.cents);
  const max = parts[0];
  const min = parts[parts.length - 1];
  return max === min
    ? `${formatMoney(max)} para cada um`
    : `De ${formatMoney(min)} a ${formatMoney(max)} para cada um (centavos ajustados)`;
}

function describeCustom(missing: number): string {
  if (missing > 0) return `Faltam ${formatMoney(missing)}`;
  if (missing < 0) return `Passou ${formatMoney(missing)}`;
  return 'Valores fechados.';
}

function Form({ expense }: { expense?: Expense }) {
  const { room, run, busy } = useRoom();
  const [, navigate] = useLocation();
  const back = roomPath(room.code);

  const [cents, setCents] = useState(expense?.cents ?? 0);
  const [title, setTitle] = useState(expense?.title ?? '');
  const [paidBy, setPaidBy] = useState(expense?.paidBy ?? room.me);
  const [chosen, setChosen] = useState(
    () => new Set(expense ? expense.shares.map((s) => s.memberId) : room.members.map((m) => m.id)),
  );
  const [amounts, setAmounts] = useState<Amounts | null>(
    expense?.custom ? toAmounts(expense.shares) : null,
  );
  const [confirming, setConfirming] = useState(false);

  const ids = room.members.map((member) => member.id).filter((id) => chosen.has(id));
  const everyone = ids.length === room.members.length;
  const missing = amounts ? cents - ids.reduce((sum, id) => sum + (amounts[id] ?? 0), 0) : 0;
  const ready = cents > 0 && title.trim() !== '' && ids.length > 0 && missing === 0;

  const toggle = (id: number) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const shares = amounts
      ? ids
          .map((memberId) => ({ memberId, cents: amounts[memberId] ?? 0 }))
          .filter((share) => share.cents > 0)
      : splitEqual(cents, ids);
    const input = { title, cents, paidBy, custom: amounts !== null, shares };
    const saved = await run(
      (api) => api.saveExpense(input, expense?.id),
      expense ? 'Item salvo' : 'Item lançado',
    );
    if (saved) navigate(back, { replace: true });
  };

  const remove = async () => {
    if (!expense) return;
    const removed = await run((api) => api.deleteExpense(expense.id), 'Item excluído');
    if (removed) navigate(back, { replace: true });
    else setConfirming(false);
  };

  return (
    <form className="contents" onSubmit={submit}>
      <header className="top torn">
        <div className="bar">
          <Link href={back} replace className="icon-button" aria-label="Voltar">
            <Icon name="back" />
          </Link>
        </div>
        <label htmlFor="cents">{expense ? 'Valor do item' : 'Quanto custou?'}</label>
        <div className="price">
          <span>R$</span>
          <input
            id="cents"
            inputMode="numeric"
            autoComplete="off"
            value={formatNumber(cents)}
            onChange={(event) => setCents(parseCents(event.target.value))}
            autoFocus={!expense}
          />
        </div>
      </header>

      <main className="main">
        <label>
          O que foi?
          <input
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Picanha, gelo, gasolina"
            maxLength={50}
            autoComplete="off"
          />
        </label>

        <section>
          <h2 className="label">Quem pagou?</h2>
          <div className="chips">
            {room.members.map(({ id }) => (
              <PersonChip key={id} id={id} active={paidBy === id} onClick={() => setPaidBy(id)} />
            ))}
          </div>
        </section>

        <section>
          <div className="between">
            <h2 className="label">Quem divide?</h2>
            <button
              type="button"
              className="link"
              onClick={() => setChosen(new Set(everyone ? [] : room.members.map((m) => m.id)))}
            >
              {everyone ? 'Desmarcar todos' : 'Marcar todos'}
            </button>
          </div>
          <div className="chips">
            {room.members.map(({ id }) => (
              <PersonChip key={id} id={id} active={chosen.has(id)} onClick={() => toggle(id)} />
            ))}
          </div>
        </section>

        <section>
          <div className="modes">
            <button type="button" aria-pressed={!amounts} onClick={() => setAmounts(null)}>
              Partes iguais
            </button>
            <button
              type="button"
              aria-pressed={!!amounts}
              onClick={() => !amounts && setAmounts(toAmounts(splitEqual(cents, ids)))}
            >
              Valores diferentes
            </button>
          </div>
          {amounts && (
            <ul>
              {ids.map((id) => (
                <li key={id} className="row">
                  <Face id={id} />
                  <label className="grow" htmlFor={`share-${id}`}>{personOf(room, id).label}</label>
                  <input
                    id={`share-${id}`}
                    className="input share"
                    inputMode="numeric"
                    autoComplete="off"
                    value={formatNumber(amounts[id] ?? 0)}
                    onChange={(event) =>
                      setAmounts({ ...amounts, [id]: parseCents(event.target.value) })
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="result" aria-live="polite">
            {ids.length === 0
              ? 'Escolha pelo menos uma pessoa.'
              : amounts
                ? describeCustom(missing)
                : describeEqual(cents, ids)}
          </p>
        </section>

        {expense && (
          <button type="button" className="button danger" onClick={() => setConfirming(true)}>
            Excluir item
          </button>
        )}
      </main>

      <div className="foot">
        <button className="button" disabled={!ready || busy}>
          {busy ? 'Salvando...' : expense ? 'Salvar' : 'Lançar item'}
        </button>
      </div>

      {confirming && expense && (
        <Sheet title="Excluir este item?" onClose={() => setConfirming(false)}>
          <p>{expense.title} sai da conta de todo mundo. Não dá para desfazer.</p>
          <button type="button" className="button" disabled={busy} onClick={() => void remove()}>
            Excluir item
          </button>
          <button type="button" className="button outline" onClick={() => setConfirming(false)}>
            Manter
          </button>
        </Sheet>
      )}
    </form>
  );
}

export function ExpenseForm({ id }: { id?: number }) {
  const { room } = useRoom();
  // Guarda o item como estava ao abrir, para a atualização automática não mexer no que se digita.
  const [expense] = useState(() => room.expenses.find((item) => item.id === id));
  if (id !== undefined && !expense) return <NotFound message="Esse item foi excluído." />;
  return <Form expense={expense} />;
}
