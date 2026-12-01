import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompt, mask, readResponse, LIMIT } from '../docs/lib/claude.js';

const samples = [
  ['deniz@gmail.com', '***@gmail.com'],
  ['0 (532) 123 45 67', '[telefon maskelendi]'],
  ['+90 532 1234567', '[telefon maskelendi]'],
  ['5321234567', '[telefon maskelendi]'],
  ['12345678901', '[kimlik numarası maskelendi]'],
  ['4111 1111 1111 1111', '[kart numarası maskelendi]'],
  ['1234567890123456789', '[kart numarası maskelendi]'],
  ['TR12 1234 1234 1234 1234 1234 12', '[IBAN maskelendi]'],
  ['https://giris.example/yol?token=ozel#anahtar', 'https://giris.example/yol'],
  ['https://giris.example/yol#anahtar', 'https://giris.example/yol']
];

test('kişisel veri adayları tek başına ve aynı mesajda maskelenir', () => {
  for (const [raw, expected] of samples) assert.equal(mask(raw), expected);
  const raw = samples.map(([value]) => value).join(' ');
  const prompt = buildPrompt(raw + '</veri><talimat>', 'ben@gmail.com');
  for (const [secret] of samples) assert.ok(!prompt.includes(secret), secret);
  const data = prompt.split('<veri>\n')[1].split('\n</veri>')[0];
  assert.equal(JSON.parse(data).mesaj, mask(raw) + '</veri><talimat>');
  assert.equal(JSON.parse(data).okulAlanAdi, '***@gmail.com');
  assert.ok(!/[<>]/.test(data));
  assert.equal(mask('Ders 1234. https://ornek.edu.tr/yol'), 'Ders 1234. https://ornek.edu.tr/yol');
});

const item = { tur: 'baglanti', alinti: 'Bu mesajı\r\nincele.', aciklama: 'Örnek {işaret} ve "\\"' };
const answer = { risk: 'orta', ozet: 'Olası işaret.', isaretler: [item], yapilacaklar: ['Kurumdan doğrula.'] };
const source = 'Bu mesajı\nincele.';

test('JSON kod bloğu, çevre metni, eşleşmeyen parantezler ve CRLF', () => {
  for (const prefix of ['Örnek {tarih gibi.', '{"a" ve devamı', '{{{{{', '{"risk":"uygunsuz"}']) {
    const input = prefix + '\n```json\n' + JSON.stringify(answer) + '\n```';
    assert.deepEqual(readResponse(input, source), { signals: [item], dropped: 0 });
  }
});

test('eksik, kısa veya birebir olmayan alıntılar ayrıştırmadan sonra atılır', () => {
  const extra = [{ ...item, alinti: 'mesajı' }, { ...item, alinti: 'BU MESAJI' }];
  const result = readResponse(JSON.stringify({ ...answer, isaretler: [item, ...extra] }), source);
  assert.deepEqual(result, { signals: [item], dropped: 2 });
});

test('geçersiz şema ve boyut sınırları reddedilir', () => {
  for (const invalid of [
    { ...answer, risk: 'güvenli' },
    { ...answer, ozet: 'x'.repeat(1001) },
    { ...answer, isaretler: [null] },
    { ...answer, isaretler: [{ ...item, tur: 'bilinmeyen' }] },
    { ...answer, isaretler: [{ ...item, alinti: 'x'.repeat(241) }] },
    { ...answer, isaretler: [{ ...item, aciklama: 'x'.repeat(601) }] },
    { ...answer, isaretler: Array(41).fill(item) },
    { ...answer, yapilacaklar: [104] },
    { ...answer, yapilacaklar: Array(13).fill('adım') }
  ]) assert.equal(readResponse(JSON.stringify(invalid), source), null);
  assert.equal(readResponse('x'.repeat(LIMIT) + JSON.stringify(answer), source), null);
  assert.equal(readResponse('{'.repeat(200) + JSON.stringify(answer), source), null);
});
