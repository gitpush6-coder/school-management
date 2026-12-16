export function appendRecognizedText(existingText = '', finalChunk = '') {
  const cleanChunk = typeof finalChunk === 'string' ? finalChunk.trim() : '';
  if (!cleanChunk) return existingText;

  const base = typeof existingText === 'string' ? existingText.trimEnd() : '';
  return base ? `${base} ${cleanChunk}` : cleanChunk;
}
