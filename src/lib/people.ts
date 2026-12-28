import type { RoomState } from '../../shared/types';

/** Nome para mostrar e posição na sala, que define a cor da pessoa. */
export function personOf(room: RoomState, id: number) {
  const index = room.members.findIndex((member) => member.id === id);
  const member = room.members[index];
  return {
    index: Math.max(index, 0),
    name: member?.name ?? 'Alguém',
    label: id === room.me ? 'Você' : (member?.name ?? 'Alguém'),
    pix: member?.pix ?? null,
  };
}
