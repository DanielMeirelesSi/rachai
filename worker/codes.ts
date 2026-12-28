// 32 símbolos sem letras que se confundem (i, l, o, u).
const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';

function randomText(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => ALPHABET[byte & 31]).join('');
}

/** 60 bits aleatórios: dá para mandar no WhatsApp, mas não para adivinhar. */
export const newRoomCode = () => randomText(12).replace(/(.{4})(?=.)/g, '$1-');

export const newToken = () => randomText(28);

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
