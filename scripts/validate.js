'use strict';
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual: equal } = require('node:util');
const KINDS = ['storylines', 'developments', 'briefs'];
const FILE = 'published/intelligence.json';
const TRACKS = ['relationships', 'credit', 'transactions', 'trust', 'capabilities', 'transformation'];
const REGIONS = ['global', 'north-america', 'europe', 'asia-pacific', 'middle-east', 'africa', 'latin-america'];
const date = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
function requireThat(ok, message) { if (!ok) throw Error(message); }
function fields(record, allowed) { requireThat(record && typeof record === 'object' && !Array.isArray(record) && Object.keys(record).every(k => allowed.includes(k)), 'Unknown/private field'); }
function text(s) { return typeof s === 'string' && s.trim().length > 0; }
function strings(a) { return Array.isArray(a) && a.every(text); }
function validate(data, catalogue) {
  fields(data, ['schemaVersion', 'timezone', ...KINDS]);
  requireThat(data.schemaVersion === 1 && data.timezone === 'Asia/Jakarta', 'Unsupported schema');
  const ids = new Map(), dates = new Set();
  const common = ['id', 'title', 'summary', 'status', 'publishedAt', 'relatedContent', 'corrections'];
  const extra = {
    storylines: ['track'],
    developments: ['eventDate', 'sourcePublishedAt', 'verifiedAt', 'whatChanged', 'bankingImplication', 'uncertainty', 'recommendation', 'eventStage', 'regions', 'storylineIds', 'sources', 'claims', 'supersedes', 'supersededBy'],
    briefs: ['coverageDate', 'researchCutoff', 'researchStatus', 'coverageNote', 'regionsReviewed', 'tracksReviewed', 'developmentIds', 'quiet', 'takeaways', 'actions', 'watch']
  };
  for (const kind of KINDS) {
    requireThat(Array.isArray(data[kind]), 'Missing collection');
    for (const r of data[kind]) {
      fields(r, [...common, ...extra[kind]]);
      requireThat(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.id) && !ids.has(r.id), 'Invalid/duplicate ID'); ids.set(r.id, { ...r, kind });
      requireThat(r.status === 'published' && text(r.title) && text(r.summary) && date(r.publishedAt), 'Only complete public records');
      requireThat(Array.isArray(r.relatedContent), 'Missing public relationships');
      for (const ref of r.relatedContent) {
        fields(ref, ['type', 'id', 'reason', 'title', 'url']);
        const target = catalogue[ref.type + ':' + ref.id];
        requireThat(target && target.url === ref.url && target.title === ref.title && text(ref.reason) && /^\/(?!\/)/.test(ref.url), 'Unregistered related content');
      }
      requireThat(Array.isArray(r.corrections || []), 'Invalid corrections');
      for (const c of r.corrections || []) { fields(c, ['date', 'note']); requireThat(date(c.date) && text(c.note), 'Invalid correction'); }
      if (kind === 'storylines') requireThat(TRACKS.includes(r.track), 'Invalid track');
      if (kind === 'developments') {
        requireThat(['eventDate', 'sourcePublishedAt', 'verifiedAt'].every(k => date(r[k])), 'Invalid evidence dates');
        requireThat(['whatChanged', 'bankingImplication', 'uncertainty', 'recommendation'].every(k => text(r[k])), 'Missing analysis');
        requireThat(['announcement', 'pilot', 'deployment', 'measured-outcome', 'regulation', 'research', 'correction'].includes(r.eventStage), 'Invalid stage');
        requireThat(strings(r.regions) && r.regions.length && r.regions.every(x => REGIONS.includes(x)), 'Invalid regions');
        requireThat(strings(r.storylineIds) && r.storylineIds.length && strings(r.supersedes || []), 'Invalid storyline references');
        requireThat(Array.isArray(r.sources) && r.sources.length, 'Missing sources');
        for (const s of r.sources) {
          fields(s, ['url', 'title', 'publisher', 'publishedAt', 'type', 'urlStatus']);
          requireThat(['https:', 'http:'].includes(new URL(s.url).protocol) && text(s.title) && text(s.publisher) && date(s.publishedAt) && ['primary', 'authoritative', 'secondary'].includes(s.type) && ['verified', 'unverified'].includes(s.urlStatus), 'Invalid source');
        }
        requireThat(r.sources.some(s => ['primary', 'authoritative'].includes(s.type) && s.urlStatus === 'verified'), 'No verified original/authoritative source');
        requireThat(Array.isArray(r.claims) && r.claims.length, 'Missing claims');
        for (const c of r.claims) {
          fields(c, ['kind', 'text', 'sourceIndexes']);
          requireThat(['verified-fact', 'company-claim', 'proposal', 'analysis'].includes(c.kind) && text(c.text) && Array.isArray(c.sourceIndexes) && c.sourceIndexes.length && c.sourceIndexes.every(i => Number.isInteger(i) && r.sources[i]), 'Invalid provenance');
        }
      }
      if (kind === 'briefs') {
        requireThat(date(r.coverageDate) && !dates.has(r.coverageDate), 'Duplicate/invalid coverage date'); dates.add(r.coverageDate);
        requireThat(text(r.researchCutoff) && !isNaN(Date.parse(r.researchCutoff)) && /Z$|[+-]\d\d:\d\d$/.test(r.researchCutoff), 'Missing dated research cutoff');
        requireThat(['partial', 'complete'].includes(r.researchStatus) && text(r.coverageNote), 'Failed/undisclosed coverage');
        requireThat(strings(r.regionsReviewed) && r.regionsReviewed.every(x => REGIONS.includes(x)) && strings(r.tracksReviewed) && r.tracksReviewed.every(x => TRACKS.includes(x)), 'Invalid coverage tracks');
        requireThat(strings(r.developmentIds) && strings(r.takeaways) && strings(r.watch) && Array.isArray(r.actions), 'Incomplete brief');
        if (r.researchStatus === 'complete') requireThat(REGIONS.filter(x => x !== 'global').every(x => r.regionsReviewed.includes(x)) && TRACKS.every(x => r.tracksReviewed.includes(x)), 'Incomplete research cannot claim complete');
        if (r.quiet === true) requireThat(r.researchStatus === 'complete' && !r.developmentIds.length, 'False quiet day');
        if (!r.developmentIds.length && r.researchStatus === 'complete') requireThat(r.quiet === true, 'Empty complete edition must be quiet');
        for (const a of r.actions) { fields(a, ['action', 'proposedOwner', 'urgency', 'nextStep', 'decisionDate']); requireThat(['action', 'proposedOwner', 'urgency', 'nextStep'].every(k => text(a[k])) && date(a.decisionDate), 'Invalid proposed action'); }
      }
    }
  }
  for (const r of data.developments) {
    requireThat(r.storylineIds.every(id => ids.get(id)?.kind === 'storylines'), 'Unknown storyline');
    requireThat((r.supersedes || []).every(id => id !== r.id && ids.get(id)?.kind === 'developments' && ids.get(id).eventDate <= r.eventDate), 'Invalid supersession');
    const expected = data.developments.filter(x => (x.supersedes || []).includes(r.id)).map(x => ({ id: x.id, title: x.title, eventDate: x.eventDate }));
    requireThat(equal(r.supersededBy || [], expected), 'Invalid derived supersession');
  }
  for (const b of data.briefs) requireThat(b.developmentIds.every(id => ids.get(id)?.kind === 'developments'), 'Unknown development');
  const visiting = new Set(), visited = new Set();
  function visit(r) { requireThat(!visiting.has(r.id), 'Cyclic supersession'); if (visited.has(r.id)) return; visiting.add(r.id); for (const id of r.supersedes || []) visit(ids.get(id)); visiting.delete(r.id); visited.add(r.id); }
  data.developments.forEach(visit);
  return data;
}
function appendOnly(base, next, catalogue, now = new Date()) {
  validate(base, catalogue); validate(next, catalogue);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const previous = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  const added = {};
  for (const k of KINDS) {
    for (const r of base[k]) requireThat(equal(r, next[k].find(x => x.id === r.id)), 'Existing record changed/deleted: ' + r.id);
    added[k] = next[k].filter(r => !base[k].some(x => x.id === r.id));
    requireThat(added[k].every(r => r.publishedAt === today), 'New records need actual publication date');
  }
  requireThat(added.briefs.length === 1 && added.briefs[0].coverageDate === previous, 'Exactly one preceding-day edition required');
  const brief = added.briefs[0];
  requireThat(Date.parse(brief.researchCutoff) <= now.getTime() && brief.researchCutoff.slice(0, 10) >= previous, 'Invalid current research cutoff');
  for (const d of added.developments) requireThat(brief.developmentIds.includes(d.id) && d.verifiedAt === today && d.eventDate <= previous && d.sourcePublishedAt <= today, 'Development outside edition/current verification');
  for (const s of added.storylines) requireThat(added.developments.some(d => d.storylineIds.includes(s.id)), 'Orphan storyline');
  return added;
}
function main() {
  const [base, head, mode] = process.argv.slice(2);
  requireThat(/^[a-f0-9]{40}$/.test(base) && /^[a-f0-9]{40}$/.test(head), 'Explicit base/head SHAs required');
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).trim();
  const paths = git('diff', '--name-status', '--no-renames', base, head);
  requireThat(paths === 'M\t' + FILE, 'Only the existing published JSON may change');
  for (const ref of [base, head]) requireThat(git('ls-tree', ref, '--', FILE).startsWith('100644 blob '), 'Regular file required');
  const catalogue = JSON.parse(fs.readFileSync('catalogue.json', 'utf8'));
  const read = ref => JSON.parse(git('show', ref + ':' + FILE));
  if (mode === '--append') appendOnly(read(base), read(head), catalogue);
  else validate(read(head), catalogue);
  console.log('Validated Signals data at ' + head);
}
if (require.main === module) { try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { validate, appendOnly, FILE };
