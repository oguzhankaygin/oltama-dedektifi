import { analyze } from './lib/analyze.js';
import { defang } from './lib/links.js';
import { mask, buildPrompt, readResponse } from './lib/claude.js';
import { LIMIT } from './lib/json-response.js';
import { buildScenarioPrompt, channels, readScenarioResponse, topics } from './lib/senaryo.js';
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

async function copyAndOpenClaude(text, fallback, prompt, status, isCurrent = () => true) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    // Kopyalama izni olmayan tarayıcılarda istem seçili olarak gösterilir.
  }
  if (!isCurrent()) return;
  fallback.hidden = false;
  prompt.value = text;
  if (copied) {
    window.open('https://claude.ai/new', '_blank', 'noopener');
    status.textContent = 'İstem kopyalandı. Yeni sekme açılmazsa aşağıdaki Claude bağlantısını kullan.';
  } else {
    prompt.focus();
    prompt.select();
    status.textContent = 'Otomatik kopyalama tamamlanamadı. Seçili istemi kendin kopyalayabilirsin.';
  }
}

get('open').addEventListener('click', () => {
  const current = snapshot;
  if (current) copyAndOpenClaude(current.prompt, get('fallback'), get('prompt'), claudeStatus, () => snapshot === current);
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

const defaultSet = exercises.map(([oltama, metin, aciklama]) => ({ oltama, metin, aciklama, ipuclari: [] }));
let activeSet = defaultSet;
let question = 0;
let answered = 0;
let correct = 0;
const choices = [get('phish'), get('legitimate')];
const next = get('next');
const feedback = get('feedback');
const questionText = get('question');

function showScore() {
  get('score').textContent = answered === activeSet.length
    ? `Set tamamlandı · Puan ${correct}/${activeSet.length}`
    : `Skor ${correct}/${answered} · Toplam ${activeSet.length} mesaj`;
}

const channelLabel = kanal => kanal ? ` · ${channels[kanal]}` : '';

function showQuestion() {
  const { kanal, metin } = activeSet[question];
  showScore();
  get('question-number').textContent = `Mesaj ${question + 1}/${activeSet.length}${channelLabel(kanal)}`;
  questionText.textContent = kanal ? metin : defang(metin);
  feedback.replaceChildren();
  choices.forEach(button => { button.disabled = false; });
  next.hidden = true;
}

function highlightHints(text, hints) {
  const marked = new Uint8Array(text.length);
  for (const { alinti } of hints) {
    for (let at = text.indexOf(alinti); at !== -1; at = text.indexOf(alinti, at + 1)) {
      marked.fill(1, at, at + alinti.length);
    }
  }
  const parts = [];
  for (let start = 0, end = 1; end <= text.length; end++) {
    if (marked[start] === marked[end]) continue;
    const passage = text.slice(start, end);
    parts.push(marked[start] ? element('mark', passage) : document.createTextNode(passage));
    start = end;
  }
  questionText.replaceChildren(...parts);
}

function answer(choice) {
  const { oltama, metin, aciklama, ipuclari } = activeSet[question];
  answered++;
  correct += Number(choice === oltama);
  showScore();
  highlightHints(activeSet === defaultSet ? defang(metin) : metin, ipuclari);
  feedback.replaceChildren(element('p', `${choice === oltama ? 'Doğru.' : 'Yanlış.'} ${oltama ? 'Oltama.' : 'Güvenli.'} ${defang(aciklama)}`));
  if (ipuclari.length) {
    const hints = document.createElement('ul');
    for (const { alinti, neden } of ipuclari) hints.append(element('li', `“${defang(alinti)}” · ${defang(neden)}`));
    feedback.append(element('h3', 'İpuçları'), hints);
  }
  feedback.append(element('h3', 'Dedektifin gördükleri'));
  const { signals } = analyze(metin, school);
  if (signals.length) {
    const list = document.createElement('ul');
    list.className = 'signals';
    renderSignals(list, signals);
    feedback.append(list);
  } else {
    feedback.append(element('p', 'Çevrimdışı kurallar belirgin bir işaret bulmadı.'));
  }
  choices.forEach(button => { button.disabled = true; });
  next.hidden = false;
  next.textContent = answered === activeSet.length ? 'Yeniden başla' : 'Sonraki mesaj';
  next.focus();
}

function resetExercise() {
  question = 0;
  answered = 0;
  correct = 0;
  showQuestion();
}

choices[0].addEventListener('click', () => answer(true));
choices[1].addEventListener('click', () => answer(false));
next.addEventListener('click', () => {
  if (answered === activeSet.length) resetExercise();
  else {
    question++;
    showQuestion();
  }
  choices[0].focus();
});

function renderWorksheet() {
  const rows = [];
  const answers = [];
  for (const { kanal, metin, oltama, aciklama, ipuclari } of activeSet) {
    const row = document.createElement('li');
    if (kanal) row.append(element('strong', channels[kanal]));
    row.append(element('pre', defang(metin)), element('p', '□ Oltama   □ Güvenli     İpucu ____________________'));
    rows.push(row);
    const answer = document.createElement('li');
    answer.append(element('strong', oltama ? 'Oltama' : 'Güvenli'), element('p', defang(aciklama)));
    for (const { alinti, neden } of ipuclari) answer.append(element('p', `“${defang(alinti)}” · ${defang(neden)}`));
    answers.push(answer);
  }
  get('worksheet').replaceChildren(...rows);
  get('worksheet-answers').replaceChildren(...answers);
  get('answer-key').hidden = activeSet === defaultSet;
}

function useSet(set) {
  activeSet = set;
  get('scenario-actions').hidden = set === defaultSet;
  resetExercise();
  renderWorksheet();
}

function addOptions(id, options) {
  for (const [value, title] of options) {
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.value = value;
    check.checked = true;
    const label = document.createElement('label');
    label.append(check, title);
    get(id).append(label);
  }
}
const selected = id => [...get(id).querySelectorAll('input:checked')].map(check => check.value);
addOptions('scenario-channels', Object.entries(channels));
addOptions('scenario-topics', topics.map(topic => [topic, topic]));

const promptStatus = get('scenario-prompt-status');
let promptRequest = 0;
get('scenario-options').addEventListener('change', () => {
  promptRequest++;
  get('scenario-fallback').hidden = true;
  promptStatus.textContent = '';
});
get('scenario-options').addEventListener('submit', event => {
  event.preventDefault();
  const request = ++promptRequest;
  const chosenChannels = selected('scenario-channels');
  const chosenTopics = selected('scenario-topics');
  if (!chosenChannels.length || !chosenTopics.length) {
    promptStatus.textContent = 'En az bir kanal ve bir konu seç.';
    return;
  }
  const text = buildScenarioPrompt({
    level: get('scenario-level').value, channels: chosenChannels,
    topics: chosenTopics, count: Number(get('scenario-count').value)
  });
  copyAndOpenClaude(text, get('scenario-fallback'), get('scenario-prompt'), promptStatus, () => request === promptRequest);
});

const scenarioStatus = get('scenario-status');
function importSet(text) {
  if (text.length > LIMIT) {
    scenarioStatus.textContent = 'Yanıt 100.000 karakter sınırını aşıyor.';
    return;
  }
  const result = readScenarioResponse(text);
  if (!result) {
    scenarioStatus.textContent = 'Senaryo JSON’u bulunamadı. Claude’un tam yanıtını yapıştır veya set dosyasını yükle.';
    return;
  }
  const notes = [result.senaryolar.length ? `${result.senaryolar.length} mesajlık set açıldı.` : 'Sette geçerli mesaj bulunamadı.'];
  const reasons = [
    [result.reasons.schema, 'şema, tip veya uzunluk ihlali'],
    [result.reasons.address, 'izin verilmeyen adres'],
    [result.reasons.noHints, 'geçerli ipucu olmayan oltama mesajı'],
    [result.reasons.limit, '10 öğe sınırı']
  ].filter(([count]) => count).map(([count, reason]) => `${count} ${reason}`);
  if (result.dropped) notes.push(`${result.dropped} mesaj atıldı (${reasons.join(', ')}).`);
  if (result.droppedHints) notes.push(`${result.droppedHints} ipucu mesajda birebir bulunamadığı için atıldı.`);
  if (result.unbalanced) notes.push('Set dengesiz. Tüm mesajlar aynı yanıtı bekliyor.');
  if (result.senaryolar.length) useSet(result.senaryolar);
  scenarioStatus.textContent = notes.join(' ');
}

let importRequest = 0;
get('scenario-import').addEventListener('submit', event => {
  event.preventDefault();
  importRequest++;
  importSet(get('scenario-response').value);
});
get('scenario-file').addEventListener('change', async event => {
  const input = event.currentTarget;
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  const request = ++importRequest;
  if (file.size > LIMIT * 4 + 3) {
    scenarioStatus.textContent = 'Dosya 100.000 karakter sınırını aşıyor.';
    return;
  }
  try {
    const text = await file.text();
    if (request === importRequest) importSet(text);
  } catch {
    if (request === importRequest) scenarioStatus.textContent = 'JSON dosyası okunamadı.';
  }
});
get('scenario-default').addEventListener('click', () => {
  importRequest++;
  useSet(defaultSet);
  scenarioStatus.textContent = 'Hazır set açıldı.';
  choices[0].focus();
});
get('scenario-download').addEventListener('click', () => {
  const json = JSON.stringify({ senaryolar: activeSet });
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'oltama-alistirma-seti.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
get('print').addEventListener('click', () => window.print());
useSet(defaultSet);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
