import {readFileSync} from 'node:fs';

const docs = ['START_HERE.md', 'CITY_PLAYBOOK.md', 'PROJECT_CACHE.md', 'PROJECT_COMPLETE_SPECIFICATION.md'];
const startupLimit = 4500;
const searchLimit = 8;
const excerptLimit = 220;
const read = name => readFileSync(new URL('../docs/' + name, import.meta.url), 'utf8').trimEnd();

function cityContext() {
  const sections = new Set([
    'City stages',
    'Commands | PowerShell from project root',
    'New city acceptance checklist',
  ]);
  const blocks = read('CITY_PLAYBOOK.md').split(/^## /m).slice(1);
  const selected = blocks.filter(block => sections.has(block.split(/\r?\n/, 1)[0]));
  if (selected.length !== sections.size) throw new Error('A city guide heading has changed.');
  return selected.map(block => '## ' + block.trimEnd()).join('\n\n');
}

function findContext(query) {
  const results = [];
  const seen = new Set();
  const phrase = query.toLowerCase();
  let total = 0;

  for (const name of docs) {
    for (const [index, raw] of read(name).split(/\r?\n/).entries()) {
      const line = raw.trim();
      const match = line.toLowerCase().indexOf(phrase);
      if (match < 0 || seen.has(line) || line.includes('project-context.mjs find')) continue;
      seen.add(line);
      total++;
      if (results.length >= searchLimit) continue;

      const start = Math.max(0, match - 55);
      const end = start + excerptLimit;
      const excerpt = (start ? '…' : '') + line.slice(start, end) + (end < line.length ? '…' : '');
      results.push(`docs/${name}:${index + 1}  ${excerpt}`);
    }
  }
  if (!total) return 'No matches. Try a phase number or a shorter phrase.';
  if (total > searchLimit) results.push(`Showing ${searchLimit} of ${total} matches. Try a more specific phrase.`);
  return results.join('\n');
}

const [mode = 'start', ...terms] = process.argv.slice(2);
if (mode === 'start' && !terms.length) {
  const startup = read('START_HERE.md');
  if (startup.length > startupLimit) throw new Error('Shorten docs/START_HERE.md to 4,500 characters.');
  console.log(startup);
} else if (mode === 'city' && !terms.length) {
  console.log(cityContext());
} else if (mode === 'find' && terms.join(' ').trim()) {
  console.log(findContext(terms.join(' ').trim()));
} else {
  const help = mode === '--help' || mode === '-h';
  console[help ? 'log' : 'error']('Usage: node tools/project-context.mjs [start | city | find <phrase>]');
  process.exitCode = help ? 0 : 1;
}
