// Minimal ZIP reader for EPUB and CBZ, using the built-in DecompressionStream.
export async function unzip(blob) {
  const tail = new DataView(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Not a valid ZIP file');
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true), offset = tail.getUint32(end + 16, true);
  const dir = new DataView(await blob.slice(offset, offset + size).arrayBuffer());
  const entries = new Map();
  for (let i = 0, p = 0; i < count; i++) {
    const method = dir.getUint16(p + 10, true), packed = dir.getUint32(p + 20, true);
    const nameLen = dir.getUint16(p + 28, true), extra = dir.getUint16(p + 30, true);
    const comment = dir.getUint16(p + 32, true), local = dir.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, nameLen));
    entries.set(name, async () => {
      const head = new DataView(await blob.slice(local, local + 30).arrayBuffer());
      const start = local + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const data = blob.slice(start, start + packed);
      if (method === 0) return data;
      if (method !== 8) throw new Error('Unsupported ZIP compression');
      return new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    });
    p += 46 + nameLen + extra + comment;
  }
  return entries;
}
