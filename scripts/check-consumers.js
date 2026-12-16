'use strict';
const ORIGINS = ['https://aiforbusinessbanking.com', 'https://staging--aiforbusinessbanking.netlify.app'];
async function inspect(origin, fetcher = fetch) {
  const response = await fetcher(origin + '/content/signals/public-intelligence.json?alignment=' + Date.now(), {signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error(origin + ': feed HTTP ' + response.status);
  const data = await response.json();
  if (data.feed?.mode !== 'live' || !/^[a-f0-9]{64}$/.test(data.feed.revision)) throw Error(origin + ': live feed unavailable');
  const teller = await fetcher(origin + '/.netlify/functions/rag', {method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({surface:'teller',query:'Give me the latest daily brief',timezone:'Asia/Jakarta'}),signal:AbortSignal.timeout(10000)});
  if (!teller.ok) throw Error(origin + ': Teller HTTP ' + teller.status);
  const result = await teller.json();
  const latest = data.briefs.slice().sort((a,b)=>b.coverageDate.localeCompare(a.coverageDate))[0];
  if (result.coverage?.feed?.mode !== 'live' || result.coverage.feed.revision !== data.feed.revision || result.chunks[0]?.id !== latest?.id) throw Error(origin + ': Teller revision/edition mismatch');
  return {origin,revision:data.feed.revision,coverageDate:latest?.coverageDate};
}
async function check(fetcher = fetch, expectedRevision) {
  const values = await Promise.all(ORIGINS.map(origin=>inspect(origin,fetcher)));
  if (values[0].revision !== values[1].revision) throw Error('Production/staging Signals revision mismatch');
  if (expectedRevision && values.some(value=>value.revision!==expectedRevision)) throw Error('Consumers have not reached the published content revision');
  return values;
}
if (require.main === module) (async()=>{
  const expected = require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('published/intelligence.json')).digest('hex');
  for(let attempt=0;attempt<6;attempt++) {
    try { console.log(JSON.stringify(await check(fetch, expected))); return; }
    catch(error) { if(attempt===5) throw error; console.error(error.message); await new Promise(r=>setTimeout(r,60000)); }
  }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={inspect,check};
