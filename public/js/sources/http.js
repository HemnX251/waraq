export const proxied = (url) => '/proxy?url=' + encodeURIComponent(url);
export async function get(url, type = 'json') {
  const r = await fetch(proxied(url));
  if (!r.ok) throw new Error(`The source answered with error ${r.status}`);
  return r[type]();
}
