import { inviteLink, whatsappLink } from '../lib/links';
import { copyText } from '../lib/toast';
import { useRoom } from '../lib/useRoom';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export function InviteSheet({ onClose }: { onClose: () => void }) {
  const { room } = useRoom();
  const link = inviteLink(room.code);
  return (
    <Sheet title="Chama a galera" onClose={onClose}>
      <p>Quem abrir o link entra direto na sala.</p>
      <p className="code">{link}</p>
      <a className="button" href={whatsappLink(room.code, room.name)} target="_blank" rel="noreferrer">
        <Icon name="share" />Mandar no WhatsApp
      </a>
      <button type="button" className="button outline" onClick={() => void copyText(link, 'Link copiado')}>
        <Icon name="copy" />Copiar link
      </button>
    </Sheet>
  );
}
