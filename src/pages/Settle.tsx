import { useState } from 'react';
import { type Debt, formatMoney } from '../../shared/money';
import { Icon } from '../components/Icon';
import { PaySheet } from '../components/PaySheet';
import { Face } from '../components/Person';
import { personOf } from '../lib/people';
import { useRoom } from '../lib/useRoom';

export function Settle() {
  const { room, debts, run, busy } = useRoom();
  const [paying, setPaying] = useState<number | null>(null);
  const label = (id: number) => personOf(room, id).label;
  const target = (id: number) => (id === room.me ? 'você' : label(id));

  const mine = debts.filter((debt) => debt.from === room.me);
  const toReceive = debts.filter((debt) => debt.to === room.me);
  const others = debts.filter((debt) => debt.from !== room.me && debt.to !== room.me);
  const current = mine.find((debt) => debt.to === paying);

  const row = (debt: Debt) => (
    <li key={`${debt.from}-${debt.to}`} className="row">
      <Face id={debt.from} />
      <span className="grow">
        <b>{label(debt.from)}</b>
        <span className="hint">paga para {target(debt.to)}</span>
      </span>
      <span className={`amount ${debt.to === room.me ? 'get' : ''}`}>{formatMoney(debt.cents)}</span>
      {debt.to === room.me && (
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => void run((api) => api.pay(debt), 'Pagamento marcado')}
        >
          Recebi
        </button>
      )}
    </li>
  );

  return (
    <>
      {mine.length === 0 ? (
        <p className="label">
          {room.expenses.length === 0
            ? 'O acerto aparece aqui depois do primeiro item.'
            : 'Você não deve nada para ninguém.'}
        </p>
      ) : (
        <section className="stack">
          <h2 className="label">Você paga</h2>
          {mine.map((debt) => (
            <div key={debt.to} className="debt">
              <div className="debt-people">
                <Face id={debt.from} />
                <Icon name="arrow" />
                <Face id={debt.to} />
                <span>{label(debt.to)}</span>
              </div>
              <strong className="owe">{formatMoney(debt.cents)}</strong>
              <button type="button" className="button" onClick={() => setPaying(debt.to)}>Pagar</button>
            </div>
          ))}
        </section>
      )}

      {toReceive.length > 0 && (
        <section>
          <h2 className="label">Você recebe</h2>
          <ul>{toReceive.map(row)}</ul>
        </section>
      )}
      {others.length > 0 && (
        <section>
          <h2 className="label">Entre os outros</h2>
          <ul>{others.map(row)}</ul>
        </section>
      )}
      {room.payments.length > 0 && (
        <section>
          <h2 className="label">Já pagos</h2>
          <ul>
            {room.payments.map((payment) => (
              <li key={payment.id} className="row">
                <Face id={payment.from} />
                <span className="grow">
                  <b>{label(payment.from)}</b>
                  <span className="hint">pagou para {target(payment.to)}</span>
                </span>
                <span className="amount">{formatMoney(payment.cents)}</span>
                {(payment.from === room.me || payment.to === room.me) && (
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() => void run((api) => api.undoPayment(payment.id), 'Pagamento desfeito')}
                  >
                    Desfazer
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {current && <PaySheet debt={current} onClose={() => setPaying(null)} />}
    </>
  );
}
