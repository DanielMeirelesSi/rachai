import { Link } from 'wouter';
import { formatMoney, formatNumber } from '../../shared/money';
import type { Expense } from '../../shared/types';
import { Face } from '../components/Person';
import { roomPath } from '../lib/links';
import { personOf } from '../lib/people';
import { useRoom } from '../lib/useRoom';

function ExpenseRow({ expense }: { expense: Expense }) {
  const { room } = useRoom();
  const mine = expense.shares.find((share) => share.memberId === room.me);
  const payer = personOf(room, expense.paidBy).label;
  const people = expense.shares.length;
  const split =
    people === 1
      ? `fica com ${personOf(room, expense.shares[0].memberId).label.replace('Você', 'você')}`
      : people === room.members.length
        ? 'todos dividem'
        : `${people} dividem`;

  return (
    <li>
      <Link href={`${roomPath(room.code)}/item/${expense.id}`} className="row">
        <Face id={expense.paidBy} />
        <span className="grow">
          <b>{expense.title}</b>
          <span className="hint">{payer} pagou, {split}</span>
        </span>
        <span className="amount">
          {formatMoney(expense.cents)}
          <small>{mine ? `sua parte ${formatNumber(mine.cents)}` : 'você não entra'}</small>
        </span>
      </Link>
    </li>
  );
}

export function Expenses() {
  const { room } = useRoom();
  if (room.expenses.length === 0) {
    return (
      <div className="empty">
        <h2>Nada lançado ainda</h2>
        <p>Comprou alguma coisa para o rolê? Lance o valor e escolha quem divide.</p>
      </div>
    );
  }
  return (
    <ul>
      {room.expenses.map((expense) => <ExpenseRow key={expense.id} expense={expense} />)}
    </ul>
  );
}
