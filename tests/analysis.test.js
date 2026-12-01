import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../docs/lib/analyze.js';
import { defang } from '../docs/lib/links.js';
import { exercises, school } from '../docs/lib/exercises.js';

const has = (text, type, severity) => analyze(text, school).signals.some(item => item.tur === type && item.onem === severity);

const prose = [
  ['kimlik_bilgisi', 'yuksek', ['ŞİFRENİZİ girin', 'Parolanı gir', 'DOĞRULAMA KODUNU GİR', 'SMS kodunu yaz', 'Tek kullanımlık kodu gönder', 'T.C. kimlik no gir', 'Kart numaranı gir', 'CVV gir', 'Güvenlik kodunu yaz', 'IBAN’a para gönder'], 'Bugün öğrenci kartını yanında getir.'],
  ['aciliyet', 'orta', ['24 saat içinde', 'Hesabınız kapatılacak', 'HESABINIZ ASKIYA ALINACAK', 'SON UYARI', 'hemen tıklayın', 'derhal bilgilerinizi güncelleyin', 'AKSİ HALDE'], 'Kütüphaneye hemen uğramanıza gerek yok.'],
  ['odul', 'orta', ['BURS KAZANDINIZ', 'İADENİZ HESABINIZA yatırılacak', 'ödül', 'hediye çeki', 'ücretsiz telefon', 'kazandınız'], 'Ödünç kitabın iade tarihi 5 Aralık; ücretsiz seminer salıda.'],
  ['kanal', 'orta', ["WhatsApp’tan yaz", 'Telegram', 'BU NUMARAYI ARA', 'QR KODU OKUT'], 'E-postayı okuduğunda yanıtla.'],
  ['diger', 'bilgi', ['SAYIN KULLANICI', 'Değerli müşterimiz', 'SEVGİLİ ÖĞRENCİ'], 'Merhaba Deniz.']
];
for (const [type, severity, positives, negative] of prose) {
  test(type, () => {
    for (const text of positives) assert.ok(has(text, type, severity), text);
    assert.ok(!has(negative, type, severity), negative);
  });
}

test('güvenlik uyarısı bilgi düzeyindedir ve diğer cümleyi bastırmaz', () => {
  for (const warning of ['Şifrenizi kimseyle paylaşmayın.', 'Şifreni asla paylaşma.', 'Kurumlar şifrenizi istemez.']) {
    assert.ok(has(warning, 'kimlik_bilgisi', 'bilgi'));
    assert.ok(!has(warning, 'kimlik_bilgisi', 'yuksek'));
    const { signals } = analyze(warning + ' Şifreni gir.');
    assert.equal(signals.find(item => item.onem === 'yuksek').alinti, 'Şifreni gir.');
  }
});

const links = [
  ['IP', 'https://127.0.0.1/a', 'https://ip.example/a'],
  ['IP', 'https://[::1]/a', 'https://ip.example/a'],
  ['punycode', 'https://örnek.example/a', 'https://ornek.example/a'],
  ['punycode', 'https://xn--rnek-4qa.example', 'https://ornek.example'],
  ['HTTP', 'http://a.example/a', 'https://a.example/a'],
  ['okulunun adını', 'https://ornek-edu-tr.giris.example', 'https://obs.ornek.edu.tr'],
  ['ortasında', 'https://ornek.edu.tr.giris.example', 'https://obs.ornek.edu.tr'],
  ['ortasında', 'https://edevlet.gov.tr.giris.example', 'https://a.gov.tr/a'],
  ['çok sayıda', 'https://a.b.c.d.example', 'https://a.b.c.example'],
  ['kullanıcı bilgisi', 'https://obs.ornek.edu.tr@giris.example', 'https://obs.ornek.edu.tr/?ref=a@b'],
  ['benziyor', 'https://0rnek.edu.tr', 'https://obs.ornek.edu.tr'],
  ['benziyor', 'https://omek.edu.tr', 'https://abcde.edu.tr'],
  ...'bit.ly tinyurl.com t.co cutt.ly is.gd rebrand.ly shorturl.at t.ly'.split(' ').map(name =>
    ['Kısaltılmış', 'https://' + name + '/a', 'https://bit.ly.example/a'])
];
for (const [reason, positive, negative] of links) {
  test('bağlantı: ' + positive, () => {
    assert.ok(analyze(positive, school).signals.some(item => item.aciklama.includes(reason)));
    assert.ok(!analyze(negative, school).signals.some(item => item.aciklama.includes(reason)));
  });
}

test('geçersiz bağlantı atlanır ve okulun alt alanı işaret üretmez', () => {
  assert.deepEqual(analyze('https://[xyz] https://obs.ornek.edu.tr', school).signals, []);
});

test('HTML metni ile href karşılaştırılır ve diğer HTML öznitelikleri yok sayılır', () => {
  const attack = '<a class="x" href="https://giris.example" title="a > b">https://obs.ornek.edu.tr</a>';
  const [item] = analyze(attack, school).signals;
  assert.equal(item.onem, 'yuksek');
  assert.equal(item.alinti, attack);
  assert.deepEqual(analyze(`<a href='https://obs.ornek.edu.tr'>obs.ornek.edu.tr</a><img src="http://127.0.0.1"><script>Şifreni gir</script>`, school).signals, []);
});

test('From ve Reply-To alanları ve Türkçe başlıklar', () => {
  const parsed = analyze('KİMDEN: "Ornek Üniversitesi Bilgi İşlem" <test@gmail.com>\r\nYANITLA: <test@yanit.example>', school);
  assert.equal(parsed.signals.filter(item => item.tur === 'gonderen' && item.onem === 'yuksek').length, 2);
  assert.ok(parsed.signals.some(item => item.onem === 'orta'));
  assert.deepEqual(analyze('From: "Ornek Üniversitesi" <duyuru@obs.ornek.edu.tr>\nReply-To: cevap@obs.ornek.edu.tr', school).signals, []);
  assert.deepEqual(analyze('From: Deniz <deniz@gmail.com>\nReply-To: Deniz <cevap@gmail.com>', school).signals, []);
});

test('riskli dosya uzantıları ve çift uzantı', () => {
  for (const extension of 'exe scr js vbs bat cmd iso img html htm zip rar 7z docm xlsm pptm'.split(' ')) {
    assert.ok(has('Dosya: ek.' + extension.toUpperCase() + '.', 'ek', 'yuksek'), extension);
  }
  assert.ok(analyze('Ek: fatura.pdf.exe').signals.some(item => item.aciklama.includes('çift uzantı')));
  assert.deepEqual(analyze('Ek: takvim.pdf ve dosya.executable. https://okul.example/app.js').signals, []);
});

test('orijinal alıntı, cümle sınırı, 240 karakter ve risk eşikleri', () => {
  const source = 'İlk cümle. HEMEN tıkla. Burs KAZANDINIZ.';
  assert.equal(analyze(source).risk, 'Dikkat');
  assert.equal(analyze(source).signals[0].alinti, 'HEMEN tıkla.');
  const long = 'a '.repeat(150) + 'ŞİFRENİ gir ' + 'uzun '.repeat(60);
  const [signal] = analyze(long).signals;
  assert.ok(long.includes(signal.alinti) && signal.alinti.length <= 240 && signal.alinti.includes('ŞİFRENİ'));
  assert.match(analyze('hemen').risk, /^Belirgin/);
  assert.equal(analyze('şifreni gir').risk, 'Yüksek risk işaretleri');
});

test('10 kurgusal örnek beklenen risk düzeylerine sahip', () => {
  assert.equal(exercises.length, 10);
  assert.ok(exercises.filter(([answer]) => !answer).length >= 3);
  for (const [answer, text] of exercises) {
    const { signals, risk } = analyze(text, school);
    if (answer) assert.ok(['Yüksek risk işaretleri', 'Dikkat'].includes(risk));
    else assert.ok(!signals.some(item => item.onem === 'yuksek'));
  }
});

test('defang mutlak URL ve yalın alan adını düz metne çevirir', () => {
  assert.equal(defang('https://ornek.example/yol ve http://a.invalid/ ve obs.ornek.edu.tr'),
    'hxxps://ornek[.]example/yol ve hxxp://a[.]invalid/ ve obs[.]ornek[.]edu[.]tr');
  assert.equal(defang('Duyuru. Salı günü.'), 'Duyuru. Salı günü.');
});

test('hassas bilgi adı tek başına yüksek risk değildir; isteyen fiil veya bağlantı gerekir', () => {
  const legit = 'Şifre sıfırlama talebiniz alındı. Bu işlemi siz yapmadıysanız bilgi işlem birimine başvurun.';
  assert.ok(!analyze(legit, school).signals.some(item => item.onem === 'yuksek'));
  assert.equal(analyze('Telefonunuza gelen 6 haneli kodu bu mesaja yanıt olarak yazın.').risk, 'Yüksek risk işaretleri');
  assert.equal(analyze('Kargo ücreti için kart bilgilerinizi girin.').risk, 'Yüksek risk işaretleri');
  assert.equal(analyze('Şifrenizi https://giris.example adresinden yenileyin.').risk, 'Yüksek risk işaretleri');
});

test('kısa okul adı başka alan adlarının içinde eşleşmez, ayrı etiket olarak eşleşir', () => {
  assert.match(analyze('Podcast: https://itunes.apple.com/tr/podcast', 'itu.edu.tr').risk, /^Belirgin/);
  assert.equal(analyze('Giriş: https://itu-giris.example/login', 'itu.edu.tr').risk, 'Yüksek risk işaretleri');
  assert.match(analyze('Kimden: Yeditepe Kulübü <kulup@gmail.com>\nEtkinlik salıda.', 'ege.edu.tr').risk, /^Belirgin/);
});

test('kötü niyetli uzun girdiler 100.000 karakterde hızlı kalır', async () => {
  const { buildPrompt } = await import('../docs/lib/claude.js');
  const N = 99_000;
  for (const [name, run] of [
    ['uzun From', () => analyze('From: ' + 'a'.repeat(N))],
    ['nokta dizisi', () => analyze('a' + '.'.repeat(N) + 'b')],
    ['URL ve noktalar', () => analyze('https://a.example/' + '.'.repeat(N) + 'x')],
    ['kapanmayan a etiketi', () => analyze('<a href="x"> '.repeat(7000) + 'z')],
    ['kapanmayan script', () => analyze('<script> '.repeat(10000))],
    ['base64 gövde', () => analyze(('QUJDRA'.repeat(13) + '\n').repeat(1200))],
    ['istem', () => buildPrompt('x'.repeat(N))],
  ]) {
    const start = performance.now();
    run();
    assert.ok(performance.now() - start < 1500, name);
  }
});

test('uyarı cümlesindeki bağlantılı bilgi isteği ve ekli Telegram yakalanır', () => {
  assert.equal(analyze('Şifrenizi asla paylaşmayın; doğrulamak için şifrenizi buraya girin: https://giris.example/a').risk, 'Yüksek risk işaretleri');
  assert.ok(analyze('Telegramdan yazın.').signals.some(item => item.tur === 'kanal'));
});
