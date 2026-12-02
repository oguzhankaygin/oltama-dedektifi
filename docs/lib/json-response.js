export const LIMIT = 100_000;
export const normalizeLines = text => text.replace(/\r\n/g, '\n');

function objectEnd(text, start, ends) {
  if (ends[start]) return ends[start];
  const openings = [start];
  let quoted = false;
  for (let i = start + 1; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === '\\') {
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (!quoted && char === '{') {
      // Tırnak dışındaki her açılış, kendi başına aynı kapanışa sahiptir.
      openings.push(i);
    } else if (!quoted && char === '}') {
      ends[openings.pop()] = i + 1;
      if (!openings.length) return i + 1;
    }
  }
  for (const opening of openings) ends[opening] = -1;
  return -1;
}

export function findJsonObject(text, accept) {
  if (text.length > LIMIT) return null;
  let start = text.indexOf('{');
  if (start === -1) return null;
  const ends = new Int32Array(text.length);
  for (let attempt = 0; start !== -1 && attempt < 200; attempt++, start = text.indexOf('{', start + 1)) {
    const end = objectEnd(text, start, ends);
    if (end === -1) continue;
    try {
      const value = JSON.parse(text.slice(start, end));
      if (accept(value)) return value;
    } catch {
      // Çevre metindeki bu aday geçerli JSON olmayabilir.
    }
  }
  return null;
}
