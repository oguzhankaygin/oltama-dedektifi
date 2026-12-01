import { urls, trimUrl, lower, parseUrl, host, belongs } from './links.js';

const shorteners = new Set('bit.ly tinyurl.com t.co cutt.ly is.gd rebrand.ly shorturl.at t.ly'.split(' '));
const freeMail = new Set('gmail.com hotmail.com outlook.com yahoo.com yandex.com icloud.com proton.me'.split(' '));
const anchor = /(<a(?=[\s>])((?:[^<>"']|"[^"]{0,2000}"|'[^']{0,2000}'){0,2000})>)([\s\S]{0,2000}?)(<\/a\s*>)/gi;
const attributes = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|[^\s]+))?/g;
const tags = /<!--[^]{0,2000}?-->|<\/?[a-z][\w:-]{0,40}(?=[\s/>])(?:[^<>"']|"[^"]{0,2000}"|'[^']{0,2000}'){0,2000}>/gi;

const clean = text => text.replace(tags, '').replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi, entity => {
  const code = entity.slice(1, -1).toLowerCase();
  if (code.startsWith('#')) {
    const n = code.startsWith('#x') ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : entity;
  }
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[code];
});

// Hassas bilgi adı tek başına (ör. meşru "şifre sıfırlama talebiniz alındı" bildirimi) yüksek risk değildir;
// aynı cümlede bilgiyi isteyen bir fiil veya bağlantı varsa yüksek sayılır.
const credential = /(?<!\p{L})(?:şifre|parola|doğrulama kod|onay kod|sms kod|tek kullanımlık (?:kod|şifre)|\d+\s*haneli (?:kod|şifre)|gelen kod|t\.?\s*c\.?\s*kimlik|kimlik numara|kart numara|kart bilgi|kredi kart|banka kart|cvv|cvc|güvenlik kod|son kullanma tarih|[iı]ban[^.!?\n]{0,55}(?:para|gönder|havale|aktar))/u;
const request = /(?<!\p{L})(?:gir(?!iş)|yaz|gönder|paylaş|ilet|bildir|doğrula|onayla|güncelle|yanıtla|tıkla|doldur|öde)\p{L}*|yanıt olarak/u;
const rules = [
  ['aciliyet', 'orta', /(?<!\p{L})(?:\d+ (?:saat|dakika) içinde|hesabınız\p{L}* (?:kapatılacak|askıya alınacak|silinecek|engellenecek|dondurulacak)|son uyarı|bugün sona eriyor|aksi (?:halde|takdirde)|(?:hemen|derhal)(?:\s+\p{L}+){0,2}\s+(?:tıkla|gir(?!iş)|doğrula|güncelle|öde|onayla|yanıtla|ara)\p{L}*)(?!\p{L})/u, 'Zaman baskısı, mesajı doğrulamadan harekete geçmene neden olabilir.'],
  ['odul', 'orta', /(?<!\p{L})(?:burs kazandınız|kazandınız|ödül\p{L}*|hediye\p{L}*|para iades\p{L}*|iade\p{L}* (?:hesabınıza|yapılacak|onaylandı|bekliyor)|ücretsiz (?:hediye|telefon|internet paket|bilet))(?!\p{L})/u, 'Ödül veya para vaadini ilgili kurumun resmî kanalından doğrula.'],
  ['kanal', 'orta', /whatsapp['’]?(?:tan|dan)? (?:yaz|ulaş|mesaj)|(?<!\p{L})telegram\p{L}*|bu numarayı ara|qr kod\p{L}* okut/u, 'Başka bir kanala geçme isteği, göndereni doğrulamayı güçleştirebilir.'],
  ['diger', 'bilgi', /(?:sayın kullanıcı|değerli müşterimiz|sevgili öğrenci)(?!\p{L})/u, 'Genel hitap toplu duyurularda da görülür. Diğer işaretlerle birlikte değerlendir.']
];
const labelTokens = value => value.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const hasLabel = (value, label) => Boolean(label) && labelTokens(value).includes(label);

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++) {
      next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + Number(a[i] !== b[j])));
    }
    row = next;
  }
  return row[b.length];
}

const fold = name => name.replace(/0/g, 'o').replace(/1/g, 'l').replace(/rn/g, 'm');
function resembles(name, school) {
  if (!school || belongs(name, school)) return false;
  const count = school.split('.').length;
  const candidate = name.split('.').slice(-count).join('.');
  if (Math.abs(candidate.length - school.length) > 2) return false;
  const a = fold(candidate);
  const b = fold(school);
  return (a !== candidate || b !== school) && distance(candidate, school) <= 2 &&
    distance(a, b) < distance(candidate, school);
}

function hideBlocks(text, blank) {
  const open = /<!--|<(script|style)\b[^>]{0,2000}>/gi;
  let result = '';
  let position = 0;
  for (let match; (match = open.exec(text));) {
    const close = match[0] === '<!--' ? /-->/g : new RegExp(`</${match[1]}\\s*>`, 'gi');
    close.lastIndex = open.lastIndex;
    const end = close.exec(text);
    if (!end) break;
    result += text.slice(position, match.index) + blank(text.slice(match.index, close.lastIndex));
    position = open.lastIndex = close.lastIndex;
  }
  return result + text.slice(position);
}

export function analyze(message, schoolInput = '') {
  schoolInput = typeof schoolInput === 'string' ? schoolInput : '';
  const school = host(parseUrl(schoolInput.trim(), true));
  const signals = [];
  const seen = new Set();
  const add = (tur, onem, source, aciklama, offset = 0) => {
    const start = Math.max(0, offset - 70);
    const alinti = source.slice(start, start + 240).trim();
    const key = JSON.stringify([tur, alinti, aciklama]);
    if (!alinti || seen.has(key)) return;
    seen.add(key);
    signals.push({ tur, onem, alinti, aciklama });
  };

  function inspectLink(value, source, label = '', offset = 0) {
    const url = parseUrl(value, Boolean(label));
    if (!url) return;
    const name = host(url);
    const shown = host(parseUrl(clean(label).trim(), true));
    const authority = value.match(/^https?:[\\/]*([^/\\?#]*)/i)?.[1];
    const checks = [
      [name.startsWith('[') || /^\d+(?:\.\d+){3}$/.test(name), 'yuksek', 'Bağlantıda alan adı yerine IP adresi kullanılıyor.'],
      [name.split('.').some(part => part.startsWith('xn--')), 'orta', 'Alan adı punycode içeriyor. Benzer görünen harfler bir adresi taklit edebilir.'],
      [shorteners.has(name), 'orta', 'Kısaltılmış bağlantı hedef adresi gizler.'],
      [url.protocol === 'http:', 'orta', 'HTTP bağlantısı aktarım sırasında şifreleme sağlamaz.'],
      [school && !belongs(name, school) && hasLabel(name, school.split('.')[0]), 'yuksek', 'Alan adı okulunun adını içeriyor ancak okulunun alan adı altında yer almıyor.'],
      [/(?:edu|gov)\.tr\./.test(name), 'yuksek', 'Kurumsal uzantıyı andıran bölüm alan adının ortasında.'],
      [name.split('.').length >= 5, 'bilgi', 'Alan adında çok sayıda nokta var. Adresin sonuna da bak.'],
      [shown && shown !== name, 'yuksek', 'Görünen bağlantı adı ile hedef alan adı farklı.'],
      [Boolean(authority?.includes('@') || url.username || url.password), 'yuksek', 'Adresin başında kullanıcı bilgisi bölümü var. Gerçek hedef için alan adını kontrol et.'],
      [resembles(name, school), 'yuksek', 'Alan adı okulunun adresine benziyor. Rakamlar veya benzer harfler adresi taklit edebilir.']
    ];
    for (const [match, severity, explanation] of checks) {
      if (match) add('baglanti', severity, source, explanation, offset);
    }
  }

  const blank = value => value.replace(/[^\r\n]/g, ' ');
  // Boşluksuz çok uzun diziler (ör. ham e-postadaki base64) anlam taşımaz ve bazı düzenli ifadeleri
  // karesel yavaşlatır. Konumlar korunsun diye 300 karakterden sonrası aynı uzunlukta boşlukla değiştirilir;
  // alıntılar yine özgün mesajdan alınır.
  const work = message.replace(/\S{301,}/g, run => run.slice(0, 300) + ' '.repeat(run.length - 300));
  const visible = hideBlocks(work, blank);
  const plain = visible.replace(anchor, (source, opening, attrs, label, closing) => {
    const href = [...attrs.matchAll(attributes)].find(item => lower(item[1]) === 'href');
    const value = href?.[2] ?? href?.[3];
    if (value) inspectLink(clean(value), source, label, 2 + href.index);
    return blank(opening) + label + blank(closing);
  }).replace(tags, blank);

  const schoolLabel = lower(schoolInput.trim().replace(/^https?:\/\//i, '').split('.')[0]);
  let from;
  let reply;
  for (const line of work.split(/\r?\n/)) {
    const header = line.match(/^\s*([^:]+):\s*(.*)$/);
    if (!header) continue;
    const key = lower(header[1].trim());
    if (!['kimden', 'from', 'reply-to', 'yanıtla'].includes(key)) continue;
    const address = header[2].match(/<([^<>\s]+@[^<>\s]+)>|([^\s<>]+@[^\s<>]+)/u);
    const domain = address && host(parseUrl((address[1] ?? address[2]).split('@').at(-1), true));
    if (!domain) continue;
    if (key === 'reply-to' || key === 'yanıtla') {
      reply ??= { domain, line };
      continue;
    }
    from ??= { domain, line };
    const name = lower(header[2].slice(0, address.index));
    if (/kurum|üniversite|bilgi işlem|kyk|banka/.test(name) && freeMail.has(domain)) {
      add('gonderen', 'yuksek', line, 'Görünen ad kurumsal ancak adres ücretsiz bir e-posta sağlayıcısında.');
    }
    if (school && !belongs(domain, school) && (hasLabel(name, school.split('.')[0]) ||
        hasLabel(name, schoolLabel))) {
      add('gonderen', 'yuksek', line, 'Görünen ad okulunu çağrıştırıyor ancak gönderen okulunun alan adında değil.');
    }
  }
  if (from && reply && from.domain !== reply.domain) {
    add('gonderen', 'orta', reply.line, 'Yanıt adresi ile gönderenin alan adı farklı.');
  }

  for (const match of plain.matchAll(/[^\r\n]+/g)) {
    const line = match[0];
    const links = [...line.matchAll(urls())];
    const prose = line.replace(urls(), link => {
      const length = trimUrl(link).length;
      return '_'.repeat(length) + link.slice(length);
    });
    let linkIndex = 0;
    const boundaries = prose.replace(/\bt\.\s*c\./gi, value => value.replace(/\./g, '_'));
    for (const part of boundaries.matchAll(/.+?(?:[.!?]+(?=\s|$)|$)/g)) {
      const source = message.slice(match.index + part.index, match.index + part.index + part[0].length);
      while (links[linkIndex]?.index < part.index + part[0].length) {
        const link = links[linkIndex++];
        inspectLink(trimUrl(link[0]), source, '', link.index - part.index);
      }
      const segment = prose.slice(part.index, part.index + part[0].length);
      const normalized = lower(clean(segment));
      const asked = credential.exec(normalized);
      if (asked) {
        const linked = links.some(link => link.index >= part.index && link.index < part.index + part[0].length);
        // "Asla paylaşmayın" uyarısı, aynı cümlede bilgiyi bir bağlantıya isteyen oltamayı gizlememeli.
        const warning = !linked && /\basla\b|paylaşma(?:yın|yınız)?\b|istemez/.test(normalized);
        const requested = !warning && (request.test(normalized) || linked);
        add('kimlik_bilgisi', requested ? 'yuksek' : 'bilgi', source, warning
          ? 'Mesaj bu bilgiyi paylaşmamanı söylüyor.'
          : requested
            ? 'Kurumlar genellikle şifreni, doğrulama kodunu veya ödeme bilgilerini mesajla istemez. Para talebini resmî kanaldan doğrula.'
            : 'Mesaj hassas bir bilgiden söz ediyor. Bu bilgiyi isteyen bir bağlantı veya yanıt gelirse paylaşma.', asked.index);
      }
      for (const [type, severity, pattern, explanation] of rules) {
        const found = pattern.exec(normalized);
        if (!found) continue;
        add(type, severity, source, explanation, found.index);
      }
      const file = /[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*\.(?:exe|scr|js|vbs|bat|cmd|iso|img|html?|zip|rar|7z|docm|xlsm|pptm)(?![\p{L}\p{N}_.-]|\/)/iu.exec(segment.replace(/\.(?=\s|$)/g, ' '));
      if (file) {
        const double = file[0].split('.').length > 2;
        add('ek', 'yuksek', source, double
          ? 'Dosyanın çift uzantısı var. Dosya türünü son uzantı belirler.'
          : 'Bu uzantı çalıştırılabilir içerik, makro veya arşiv içerebilir. Eki açmadan göndereni doğrula.', file.index);
      }
    }
  }
  const risk = signals.some(item => item.onem === 'yuksek') ? 'Yüksek risk işaretleri'
    : signals.filter(item => item.onem === 'orta').length >= 2 ? 'Dikkat'
    : 'Belirgin işaret bulunamadı (yine de dikkatli ol)';
  return { risk, signals };
}
