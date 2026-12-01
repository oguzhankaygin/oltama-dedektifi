export const urls = () => /https?:\/\/[^\s<>"']+/gi;
export const trimUrl = value => {
  let end = value.length;
  while (end > 0 && '.,;!?)]}'.includes(value[end - 1])) end--;
  return value.slice(0, end);
};
export const lower = value => value.toLocaleLowerCase('tr');

export function parseUrl(value, bare = false) {
  try {
    if (bare && !/^https?:\/\//i.test(value)) {
      if (value.length > 253 || !/^[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63})+$/u.test(value)) return null;
      value = 'https://' + value;
    }
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

export const host = url => url?.hostname.replace(/\.$/, '');
export const belongs = (name, domain) => name === domain || name.endsWith('.' + domain);

export function defang(text) {
  return text.replace(/https?:\/\/[^\s<>"']+|[\p{L}\p{N}-]{1,63}(?:[.。．｡][\p{L}\p{N}-]{1,63}){1,20}/giu,
    value => value.replace(/^https/i, 'hxxps').replace(/^http/i, 'hxxp').replace(/[.。．｡]/g, '[.]'));
}
