import { personOf } from '../lib/people';
import { useRoom } from '../lib/useRoom';
import { Avatar } from './Avatar';

export function Face({ id }: { id: number }) {
  const { room } = useRoom();
  const { name, index } = personOf(room, id);
  return <Avatar name={name} index={index} />;
}

interface ChipProps {
  id: number;
  active: boolean;
  onClick: () => void;
}

export function PersonChip({ id, active, onClick }: ChipProps) {
  const { room } = useRoom();
  return (
    <button type="button" className="chip" aria-pressed={active} onClick={onClick}>
      <Face id={id} />
      {personOf(room, id).label}
    </button>
  );
}
