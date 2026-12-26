export function selectSaved(titles, query, order) {
  const needle = query.trim().toLowerCase();
  const matches = titles.filter((t) => t.title.toLowerCase().includes(needle));
  if (order === 'saved') return matches;
  const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;
  return matches.sort((a, b) => compare(a.title, b.title) * (order === 'desc' ? -1 : 1));
}
