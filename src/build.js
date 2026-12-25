// Merges parts/q*.js (base bank) + extras/*.txt into bank.js (generated, gitignored), then assembles ../index.html
const fs = require('fs'), path = require('path');
const D = __dirname;
let src = '';
for (let i = 1; i <= 9; i++) src += fs.readFileSync(path.join(D, 'parts', 'q' + i + '.js'), 'utf8') + '\n';
const QS = eval('[' + src + ']');
const byId = new Map(QS.map(q => [q.id, q]));
const norm = s => String(s).toLowerCase().replace(/[ßæœøłđðþı]/g, c => ({ 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ı': 'i' }[c]))
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/#/g, ' sharp ').replace(/\$/g, 's').replace(/['’‘`´]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '');
const comp = s => norm(s).replace(/ /g, '');
const extraDir = path.join(D, 'extras');
let added = 0, skipped = 0, aliasAdded = 0; const skipLog = [];
for (const f of fs.readdirSync(extraDir).filter(f => f.endsWith('.txt')).sort()) {
  let q = null, seen = null;
  const lines = fs.readFileSync(path.join(extraDir, f), 'utf8').split('\n');
  for (const raw of lines) {
    const line = raw.trim(); if (!line || line.startsWith('//')) continue;
    if (line.startsWith('@@')) {                      // @@id|category|Prompt  -> brand-new question
      const [nid, ncat, ...pr] = line.slice(2).split('|').map(s => s.trim());
      if (byId.has(nid)) { console.error('DUPLICATE NEW ID', nid); process.exit(1); }
      q = { id: nid, category: ncat, prompt: pr.join('|'), answers: [] }; QS.push(q); byId.set(nid, q); seen = new Map();
      continue;
    }
    if (line.startsWith('@')) {
      q = byId.get(line.slice(1).trim()); if (!q) { console.error('UNKNOWN ID', line, 'in', f); process.exit(1); }
      seen = new Map(); q.answers.forEach(a => [a.a].concat(a.alias || []).forEach(v => { seen.set(comp(v), a); }));
      continue;
    }
    if (!q) { console.error('line before @id in', f, line); process.exit(1); }
    if (/^drop:/i.test(line)) { q.drop = line.slice(5).split(',').map(s => s.trim()).filter(Boolean); continue; }
    if (line.startsWith('=')) {                       // =Existing Answer|alias|alias
      const [name, ...als] = line.slice(1).split('|').map(s => s.trim());
      const a = q.answers.find(x => x.a === name); if (!a) { console.error('NO SUCH ANSWER', q.id, name); process.exit(1); }
      for (const al of als) { const c = comp(al); if (!c || seen.has(c)) { skipLog.push(q.id + ' alias dup: ' + al); continue; } seen.set(c, a); (a.alias = a.alias || []).push(al); aliasAdded++; }
      continue;
    }
    const m = line.match(/^([1-6]):\s*(.*)$/); if (!m) { console.error('BAD LINE', f, line); process.exit(1); }
    const t = +m[1];
    for (const item of m[2].split(' ; ')) {
      const [name, ...als] = item.split('|').map(s => s.trim()); if (!name) continue;
      const c = comp(name);
      if (seen.has(c)) { skipped++; skipLog.push(q.id + ' dup: ' + name + ' ~ ' + seen.get(c).a); continue; }
      const a = { a: name, t }; const okAl = [];
      for (const al of als) { const ca = comp(al); if (!ca || seen.has(ca) || ca === c) continue; okAl.push(al); }
      if (okAl.length) a.alias = okAl;
      seen.set(c, a); okAl.forEach(al => seen.set(comp(al), a));
      q.answers.push(a); added++;
    }
  }
}
const js = JSON.stringify;
const out = QS.map(q => {
  const rows = [];
  for (let t = 1; t <= 6; t++) {
    const items = q.answers.filter(a => a.t === t).map(a => '{a:' + js(a.a) + (a.alias && a.alias.length ? ',alias:' + js(a.alias) : '') + ',t:' + t + '}');
    for (let i = 0; i < items.length; i += 8) rows.push('  ' + items.slice(i, i + 8).join(','));
  }
  return '{ id:' + js(q.id) + ', category:' + js(q.category) + ', prompt:' + js(q.prompt) + (q.drop ? ', drop:' + js(q.drop) : '') + ', answers:[\n' + rows.join(',\n') + '\n]}';
}).join(',\n') + ',\n';
fs.writeFileSync(path.join(D, 'bank.js'), out);
const total = QS.reduce((n, q) => n + q.answers.length, 0);
console.log('added', added, 'skipped dup', skipped, 'aliases added', aliasAdded, '| total answers', total);
if (process.argv.includes('-v')) console.log(skipLog.join('\n'));
// assemble if v2 engine parts exist
const parts = [path.join(D,'engine','head2.html'), path.join(D,'bank.js'), path.join(D,'engine','engine1.js'), path.join(D,'engine','engine2.js')];
if (parts.every(fs.existsSync)) { fs.writeFileSync(path.join(D,'..','index.html'), parts.map(p => fs.readFileSync(p, 'utf8')).join('')); console.log('assembled index.html'); }
