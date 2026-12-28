import { describe, expect, it } from 'vitest';
import { buildPixCode, crc16, parsePixKey } from '../shared/pix';

describe('parsePixKey', () => {
  it.each([
    ['Fulano@Exemplo.com ', 'E-mail', 'fulano@exemplo.com'],
    ['529.982.247-25', 'CPF', '52998224725'],
    ['11.222.333/0001-81', 'CNPJ', '11222333000181'],
    ['12.ABC.345/01DE-35', 'CNPJ', '12ABC34501DE35'],
    ['(31) 98888-7777', 'Celular', '+5531988887777'],
    ['+55 31 98888-7777', 'Celular', '+5531988887777'],
    ['5531988887777', 'Celular', '+5531988887777'],
    ['123E4567-e12b-12d1-a456-426655440000', 'Chave aleatória', '123e4567-e12b-12d1-a456-426655440000'],
  ])('reconhece %s', (input, kind, value) => {
    expect(parsePixKey(input)).toEqual({ kind, value });
  });

  it.each(['', 'abc', '111.111.111-11', '529.982.247-26', '319.888.877-77', 'a@b', '12345'])('recusa "%s"', (input) => {
    expect(parsePixKey(input)).toBeNull();
  });
});

describe('buildPixCode', () => {
  it('calcula o CRC igual ao exemplo do manual do Banco Central', () => {
    const payload =
      '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
    expect(crc16(payload)).toBe('1D3D');
  });

  it('inclui o valor, tira acentos e fecha com o CRC', () => {
    const code = buildPixCode('a@exemplo.com', 'João Conceição', 1250);
    expect(code).toContain('540512.50');
    expect(code).toContain('5914JOAO CONCEICAO');
    expect(code).toMatch(/6304[0-9A-F]{4}$/);
  });
});
