import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const docs = new URL('../docs/', import.meta.url);
const worker = readFileSync(new URL('sw.js', docs), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', docs), 'utf8'));

test('önbellek listesi bütün site dosyalarını kapsar ve yollar çözümlenir', () => {
  const { FILES, PNGS, CACHE } = runInNewContext(worker + '\n;({ FILES, PNGS, CACHE })', {
    self: { addEventListener() {} }
  });
  assert.equal(CACHE, 'oltama-dedektifi-v2');
  for (const path of ['./', './index.html', './style.css', './app.js', './sw.js', './.nojekyll',
    './manifest.webmanifest', './ikon.svg', './lib/links.js', './lib/analyze.js',
    './lib/claude.js', './lib/exercises.js', './lib/json-response.js', './lib/senaryo.js']) assert.ok(FILES.includes(path), path);
  for (const path of FILES) assert.ok(existsSync(new URL(path, docs)), path);
  for (const { src, sizes } of manifest.icons.filter(icon => icon.type === 'image/png')) {
    assert.ok(PNGS.includes('./' + src));
    const file = new URL(src, docs);
    if (existsSync(file)) {
      assert.ok(statSync(file).size >= 24);
      const png = readFileSync(file);
      assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes);
    }
  }
  assert.ok(manifest.short_name.length <= 15);
});

test('zorunlu kaynaklar varsa PNG olmadan da service worker kurulabilir', async () => {
  const listeners = new Map();
  const added = [];
  const cache = {
    async addAll(files) { added.push(...files); },
    async add() { throw new Error('PNG henüz yok'); }
  };
  runInNewContext(worker, {
    self: { addEventListener: (event, callback) => listeners.set(event, callback) },
    caches: { open: async () => cache }
  });
  let installation;
  listeners.get('install')({ waitUntil: promise => { installation = promise; } });
  await installation;
  assert.ok(added.includes('./index.html') && added.includes('./ikon.svg'));
});

test('service worker yalnızca aynı kökenli GET istekleri için önce ağı dener', async () => {
  const listeners = new Map();
  const origin = 'https://kampus.example';
  const events = [];
  let online = true;
  const cache = {
    async put(request) { events.push(['put', request.url]); },
    async match(request, options) {
      events.push(['match', request.url, options.ignoreSearch]);
      return new Response('önbellek');
    }
  };
  runInNewContext(worker, {
    self: { location: { origin }, addEventListener: (event, callback) => listeners.set(event, callback) },
    caches: { open: async () => cache },
    fetch: async request => {
      events.push(['fetch', request.url]);
      if (!online) throw new Error('çevrimdışı');
      return new Response('ağ');
    },
    URL, Response
  });
  const request = (url, method = 'GET') => {
    let response;
    listeners.get('fetch')({ request: { url, method }, respondWith: value => { response = value; } });
    return response;
  };
  const url = origin + '/?test=1';
  assert.equal(request('https://baska.example/'), undefined);
  assert.equal(request(url, 'POST'), undefined);
  assert.equal(await (await request(url)).text(), 'ağ');
  online = false;
  assert.equal(await (await request(url)).text(), 'önbellek');
  assert.deepEqual(events, [['fetch', url], ['put', url], ['fetch', url], ['match', url, true]]);
});
