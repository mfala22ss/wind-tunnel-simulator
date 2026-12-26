/* Gives every animated part of a picture a motionless twin, shown to people who ask for less motion. Parts that never move are left alone. */
const has = (more, name) => new RegExp(`class="[^"]*\\b${name}\\b`).test(more), animates = (n) => !!n.tag && n.tag.startsWith('animate');

/* The markup as a tree: each piece is a string of words, or { tag, more, inside }. */
function parse(svg) {
  const top = { inside: [] }, open = [top]; let last = 0;
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [all, end, tag, more, shut] = m; if (m.index > last) open.at(-1).inside.push(svg.slice(last, m.index)); last = m.index + all.length;
    if (end) { open.pop(); continue; } const n = { tag, more, inside: [] }; open.at(-1).inside.push(n); if (!shut) open.push(n);
  }
  if (last < svg.length) top.inside.push(svg.slice(last)); return top.inside;
}
const write = (n) => (typeof n === 'string' ? n : `<${n.tag}${n.more}${n.inside.length ? `>${n.inside.map(write).join('')}</${n.tag}>` : '/>'}`);
const still = (n) => (typeof n === 'string' ? n : animates(n) || has(n.more, 'move') ? '' : write({ ...n, inside: n.inside.map(still).filter(Boolean) }));

function twin(n) {
  if (typeof n === 'string' || has(n.more, 'move') || has(n.more, 'still') || !/<animate/.test(write(n))) return write(n);
  if (!n.inside.some(animates)) return write({ ...n, inside: n.inside.map(twin) });
  return `<g class="move">${write(n)}</g><g class="still">${still(n)}</g>`;
}
const either = (svg) => parse(svg).map(twin).join('');
module.exports = { either };
