// Turns a plain-text book into comfortably sized parts of paragraphs.
export function splitText(raw, size = 12000) {
  const body = raw.replace(/\r/g, '')
    .replace(/^[\s\S]*?\*\*\* ?START OF [^\n]*\n/, '')
    .replace(/\*\*\* ?END OF [\s\S]*$/, '');
  const parts = [[]];
  let length = 0;
  for (const block of body.split(/\n\s*\n/)) {
    const p = block.replace(/\s*\n\s*/g, ' ').trim();
    if (!p) continue;
    if (length > size) { parts.push([]); length = 0; }
    parts.at(-1).push(p);
    length += p.length;
  }
  return parts;
}
