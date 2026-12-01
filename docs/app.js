import { analyze } from './lib/analyze.js';
import { defang } from './lib/links.js';
import { mask, buildPrompt, readResponse } from './lib/claude.js';
import { demo, exercises, school } from './lib/exercises.js';

const get = id => document.getElementById(id);
const message = get('message');
const domain = get('school');
const types = {
  kimlik_bilgisi: 'Hassas bilgi veya para isteği', aciliyet: 'Aciliyet', odul: 'Ödül veya para',
  baglanti: 'Bağlantı', gonderen: 'Gönderen', ek: 'Ek dosya', kanal: 'Kanal değiştirme', diger: 'Genel hitap veya diğer'
};
const levels = { yuksek: 'Yüksek', orta: 'Orta', bilgi: 'Bilgi' };

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function renderSignals(list, signals, imported = []) {
  const items = [...signals, ...imported];
  list.replaceChildren(...items.map(({ tur, onem, alinti, aciklama }) => {
    const row = document.createElement('li');
    row.append(
      element('strong', types[tur] + ' · ' + (levels[onem] ?? 'Claude')),
      element('blockquote', defang(alinti)),
      element('p', defang(aciklama))
    );
    return row;
  }));
}

let importedSignals = [];

function renderAnalysis() {
  const result = analyze(message.value, domain.value);
  get('risk').textContent = result.risk;
  renderSignals(get('signals'), result.signals, importedSignals);
}

const claudeStatus = get('claude-status');
let snapshot;
function resetInput() {
  snapshot = undefined;
  importedSignals = [];
  get('claude-fields').hidden = true;
  get('fallback').hidden = true;
  get('prompt').value = '';
  get('preview').textContent = '';
  get('response').value = '';
  claudeStatus.textContent = '';
  get('risk').textContent = 'Güncel mesajı incelemek için formu gönder.';
  get('signals').replaceChildren();
}

get('analysis').addEventListener('submit', event => {
  event.preventDefault();
  renderAnalysis();
});
message.addEventListener('input', resetInput);
domain.addEventListener('input', resetInput);
get('demo').addEventListener('click', () => {
  message.value = demo;
  domain.value = school;
  resetInput();
  renderAnalysis();
  message.focus();
});

get('prepare').addEventListener('click', () => {
  if (!message.value.trim()) {
    claudeStatus.textContent = 'Önce incelemek istediğin mesajı gir.';
    message.focus();
    return;
  }
  snapshot = { masked: mask(message.value), prompt: buildPrompt(message.value, domain.value) };
  get('preview').textContent = defang(snapshot.masked);
  get('claude-fields').hidden = false;
  claudeStatus.textContent = 'Maskeli önizleme hazır. Paylaşmadan önce metni kontrol et.';
});

get('open').addEventListener('click', async () => {
  const current = snapshot;
  if (!current) return;
  try {
    await navigator.clipboard.writeText(current.prompt);
    if (snapshot !== current) return;
    window.open('https://claude.ai/new', '_blank', 'noopener');
    get('fallback').hidden = false;
    get('prompt').value = current.prompt;
    claudeStatus.textContent = 'İstem kopyalandı. Yeni sekme açılmazsa aşağıdaki Claude bağlantısını kullan.';
  } catch {
    if (snapshot !== current) return;
    get('fallback').hidden = false;
    const prompt = get('prompt');
    prompt.value = current.prompt;
    prompt.focus();
    prompt.select();
    claudeStatus.textContent = 'Otomatik kopyalama tamamlanamadı. Seçili istemi kendin kopyalayabilirsin.';
  }
});

get('import').addEventListener('submit', event => {
  event.preventDefault();
  if (!snapshot) return;
  const validated = readResponse(get('response').value, snapshot.masked);
  if (!validated) {
    claudeStatus.textContent = 'Beklenen JSON yanıtı bulunamadı. Claude’un tam yanıtını tekrar yapıştır.';
    return;
  }
  importedSignals = validated.signals;
  renderAnalysis();
  claudeStatus.textContent = `${validated.signals.length} Claude işareti sonuca eklendi. ${validated.dropped} alıntı doğrulanamadığı için atlandı.`;
});

const advice = [
  ['Mesajı okuluna veya kullandığın uygulamanın bildirim aracına bildir, ardından sil.', 'Kurumun resmî adresini tarayıcının adres çubuğuna kendin yazarak git.'],
  ['Bilgi girmediysen sekmeyi kapat.', 'Dosya indirdiysen açma.'],
  ['Şifreni hemen kurumun resmî sitesinden değiştir.', 'Aynı şifreyi kullandığın diğer hesaplarda da şifreni değiştir.', 'İki adımlı doğrulamayı aç ve açık oturumları kapat.', 'Okulunun bilgi işlem birimine haber ver.'],
  ['Bankanı kartının arkasındaki numaradan hemen ara.']
];
const situation = get('situation');
function renderAdvice() {
  get('advice').replaceChildren(...advice[situation.selectedIndex].map(text => element('li', text)));
}
situation.addEventListener('change', renderAdvice);
renderAdvice();

const checks = [...get('checklist').querySelectorAll('input')];
const consent = get('consent');
const storageKey = 'oltama-dedektifi-checklist-v1';
const storageStatus = get('storage-status');
function renderProgress() {
  const count = checks.filter(check => check.checked).length;
  get('progress').value = count;
  get('progress-label').textContent = `Tamamlanan adımlar (${count}/${checks.length})`;
}
function saveChecklist() {
  try {
    if (consent.checked) {
      localStorage.setItem(storageKey, JSON.stringify(checks.map(check => check.checked)));
    } else {
      localStorage.removeItem(storageKey);
    }
    storageStatus.textContent = consent.checked ? 'Kontrol listesi bu tarayıcıda saklandı.' : 'Saklanan kontrol listesi kaldırıldı.';
  } catch {
    storageStatus.textContent = 'Tarayıcı depolamasına erişilemedi.';
  }
}
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved) && saved.length === checks.length && saved.every(value => typeof value === 'boolean')) {
    consent.checked = true;
    checks.forEach((check, index) => { check.checked = saved[index]; });
  }
} catch {
  storageStatus.textContent = 'Saklanan kontrol listesi okunamadı.';
}
get('checklist').addEventListener('change', () => {
  renderProgress();
  if (consent.checked) saveChecklist();
});
consent.addEventListener('change', saveChecklist);
get('erase').addEventListener('click', () => {
  consent.checked = false;
  checks.forEach(check => { check.checked = false; });
  saveChecklist();
  renderProgress();
  message.value = '';
  domain.value = '';
  resetInput();
});
renderProgress();

let question = 0;
let answered = 0;
let correct = 0;
const choices = [get('phish'), get('legitimate')];
const next = get('next');
const feedback = get('feedback');
function showQuestion() {
  get('score').textContent = `Skor ${correct}/${answered} · Toplam ${exercises.length} mesaj`;
  get('question-number').textContent = `Mesaj ${question + 1}/${exercises.length}`;
  get('question').textContent = defang(exercises[question][1]);
  feedback.replaceChildren();
  choices.forEach(button => { button.disabled = false; });
  next.hidden = true;
}
function answer(choice) {
  const [expected, example, explanation] = exercises[question];
  answered++;
  correct += Number(choice === expected);
  get('score').textContent = `Skor ${correct}/${answered} · Toplam ${exercises.length} mesaj`;
  const result = analyze(example, school);
  const list = document.createElement('ul');
  list.className = 'signals';
  renderSignals(list, result.signals);
  feedback.replaceChildren(
    element('p', `${choice === expected ? 'Doğru.' : 'Bu örneğin yanıtı farklı.'} ${expected ? 'Oltama.' : 'Meşru.'} ${explanation}`), list
  );
  choices.forEach(button => { button.disabled = true; });
  next.hidden = false;
  next.textContent = answered === exercises.length ? 'Yeniden başla' : 'Sonraki mesaj';
  next.focus();
}
choices[0].addEventListener('click', () => answer(true));
choices[1].addEventListener('click', () => answer(false));
next.addEventListener('click', () => {
  question = (question + 1) % exercises.length;
  if (question === 0) {
    answered = 0;
    correct = 0;
  }
  showQuestion();
  choices[0].focus();
});
for (const [, example] of exercises) {
  const row = document.createElement('li');
  row.append(element('pre', defang(example)), element('p', '□ Oltama   □ Meşru     İpucu ___________________________________'));
  get('worksheet').append(row);
}
get('print').addEventListener('click', () => window.print());
showQuestion();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
