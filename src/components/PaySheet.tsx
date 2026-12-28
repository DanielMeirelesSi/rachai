import { type Debt, formatMoney } from '../../shared/money';
import { buildPixCode } from '../../shared/pix';
import { personOf } from '../lib/people';
import { copyText } from '../lib/toast';
import { useRoom } from '../lib/useRoom';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export function PaySheet({ debt, onClose }: { debt: Debt; onClose: () => void }) {
  const { room, run, busy } = useRoom();
  const { name, pix } = personOf(room, debt.to);
  const code = pix && buildPixCode(pix, name, debt.cents);

  const markPaid = async () => {
    if (await run((api) => api.pay(debt), 'Pagamento marcado')) onClose();
  };

  return (
    <Sheet title={`Pagar ${name}`} onClose={onClose}>
      <p className="total">{formatMoney(debt.cents)}</p>
      {code ? (
        <>
          <p>Chave Pix: <b>{pix}</b></p>
          <p className="code">{code}</p>
          <button
            type="button"
            className="button"
            onClick={() => void copyText(code, 'Copiado. Agora é só colar no app do banco.')}
          >
            <Icon name="copy" />Copiar código Pix
          </button>
          <p className="hint">Confira o nome de quem recebe antes de confirmar no banco.</p>
        </>
      ) : (
        <p>{name} ainda não cadastrou uma chave Pix. Combine o pagamento por fora e marque aqui.</p>
      )}
      <button
        type="button"
        className={`button ${code ? 'outline' : ''}`}
        disabled={busy}
        onClick={() => void markPaid()}
      >
        <Icon name="check" />Já paguei
      </button>
    </Sheet>
  );
}
