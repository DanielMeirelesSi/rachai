export type PixKind = 'CPF' | 'CNPJ' | 'Celular' | 'E-mail' | 'Chave aleatória';

export interface PixKey {
  kind: PixKind;
  value: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CPF_MASK = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;
// DDDs em uso no Brasil, seguidos do nono dígito.
const MOBILE =
  /^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])9\d{8}$/;

function checkDigit(values: number[], maxWeight: number): number {
  let weight = 2;
  let sum = 0;
  for (const value of values.toReversed()) {
    sum += value * weight;
    weight = weight === maxWeight ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function hasValidDigits(text: string, maxWeight: number): boolean {
  if (new Set(text).size === 1) return false;
  const values = [...text].map((char) => char.charCodeAt(0) - 48);
  const base = values.slice(0, -2);
  const first = checkDigit(base, maxWeight);
  const second = checkDigit([...base, first], maxWeight);
  return first === values.at(-2) && second === values.at(-1);
}

/** Reconhece o tipo da chave e devolve no formato que o banco espera. */
export function parsePixKey(input: string): PixKey | null {
  const text = input.trim();
  const lower = text.toLowerCase();

  if (text.includes('@')) {
    return EMAIL.test(lower) && lower.length <= 77 ? { kind: 'E-mail', value: lower } : null;
  }
  if (UUID.test(lower)) return { kind: 'Chave aleatória', value: lower };

  const compact = text.replace(/[\s().\-/]/g, '').toUpperCase();
  if (compact.startsWith('+')) {
    const local = compact.slice(3);
    return compact.startsWith('+55') && MOBILE.test(local)
      ? { kind: 'Celular', value: `+55${local}` }
      : null;
  }
  if (/^[0-9A-Z]{12}\d{2}$/.test(compact) && hasValidDigits(compact, 9)) {
    return { kind: 'CNPJ', value: compact };
  }
  if (!/^\d+$/.test(compact)) return null;

  // Um celular pode, por acaso, também passar na conta do CPF. Parênteses desempatam.
  const looksLikePhone = text.includes('(');
  if (!looksLikePhone && compact.length === 11 && hasValidDigits(compact, 11)) {
    return { kind: 'CPF', value: compact };
  }
  // CPF com dígito errado não pode virar celular, senão o Pix vai para outra pessoa.
  if (CPF_MASK.test(text)) return null;
  if (MOBILE.test(compact)) return { kind: 'Celular', value: `+55${compact}` };
  if (compact.startsWith('55') && MOBILE.test(compact.slice(2))) {
    return { kind: 'Celular', value: `+${compact}` };
  }
  return null;
}

const field = (id: string, value: string) => id + String(value.length).padStart(2, '0') + value;

export function crc16(text: string): string {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Monta o Pix copia e cola (BR Code estático) com valor definido. */
export function buildPixCode(key: string, receiver: string, cents: number): string {
  const name =
    receiver
      .normalize('NFD')
      .replace(/[^A-Za-z0-9 ]/g, '')
      .trim()
      .toUpperCase()
      .slice(0, 25)
      .trim() || 'RECEBEDOR';

  const payload =
    field('00', '01') +
    field('26', field('00', 'br.gov.bcb.pix') + field('01', key)) +
    field('52', '0000') +
    field('53', '986') +
    field('54', (cents / 100).toFixed(2)) +
    field('58', 'BR') +
    field('59', name) +
    field('60', 'BRASIL') +
    field('62', field('05', '***')) +
    '6304';

  return payload + crc16(payload);
}
