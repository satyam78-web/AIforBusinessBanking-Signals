'use strict';
// Executed from reviewed main only, after the append-only/blob gate.
async function publish({github, context, core, wait = ms => new Promise(r => setTimeout(r, ms))}) {
  const {owner, repo} = context.repo;
  const {BASE_SHA: base, HEAD_SHA: head, EDITION_BRANCH: branch} = process.env;
  if (context.ref !== 'refs/heads/main' || !/^[a-f0-9]{40}$/.test(base) || !/^[a-f0-9]{40}$/.test(head) || !/^edition\/\d{4}-\d{2}-\d{2}$/.test(branch)) throw Error('Invalid release context');
  const list = await github.rest.pulls.list({owner, repo, state:'open', base:'main', head:owner+':'+branch});
  let pr = list.data[0];
  if (!pr) pr = (await github.rest.pulls.create({owner, repo, base:'main', head:branch,
    title:'Signals edition '+branch.slice(8), body:'Source-reviewed daily data. Trusted main validator passed; dates and partial coverage retained.'})).data;
  for (let attempt=0; attempt<60; attempt++) {
    pr = (await github.rest.pulls.get({owner, repo, pull_number:pr.number})).data;
    const current = (await github.rest.git.getRef({owner, repo, ref:'heads/main'})).data.object.sha;
    if (current!==base || pr.base.sha!==base || pr.head.sha!==head || pr.head.repo.full_name!==owner+'/'+repo || pr.user.login!=='aiforbb-signals-publisher[bot]' || pr.user.type!=='Bot' || pr.draft || pr.state!=='open') throw Error('PR identity/base/head changed; stop');
    const files = await github.paginate(github.rest.pulls.listFiles,{owner,repo,pull_number:pr.number,per_page:100});
    if (files.length!==1 || files[0].filename!=='published/intelligence.json' || files[0].status!=='modified') throw Error('PR file boundary changed');
    const checks = await github.paginate(github.rest.checks.listForRef,{owner,repo,ref:head,per_page:100});
    const validation = checks.filter(c=>c.name==='Signals validation' && c.app?.slug==='github-actions');
    if (validation.some(c=>c.status==='completed' && c.conclusion!=='success')) throw Error('Validation failed');
    if (validation.length && validation.every(c=>c.status==='completed' && c.conclusion==='success')) {
      const merged = await github.rest.pulls.merge({owner,repo,pull_number:pr.number,sha:head,merge_method:'merge'});
      if (!merged.data.merged) throw Error('Merge not confirmed');
      await core.summary.addHeading('Signals published').addLink('Content revision',`https://github.com/${owner}/${repo}/commit/${merged.data.sha}`).write();
      return;
    }
    await wait(10000);
  }
  throw Error('Timed out waiting for independent checks; PR preserved');
}
module.exports = { publish };
