'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {validate,appendOnly}=require('../scripts/validate');
const {publish}=require('../scripts/publish');
const catalogue=require('../catalogue.json');
const baseline=()=>structuredClone(require('../published/intelligence.json'));
const now=new Date('2026-12-17T00:00:00Z');
function next() { const d=baseline(); d.briefs.push({...d.briefs.at(-1),id:'brief-2026-12-16',coverageDate:'2026-12-16',publishedAt:'2026-12-17',researchCutoff:now.toISOString(),researchStatus:'partial',quiet:false}); return d; }
test('published seed retains provenance and new prior-day partial edition is accepted',()=>{
  validate(baseline(),catalogue); assert.equal(appendOnly(baseline(),next(),catalogue,now).briefs.length,1);
});
test('history edits, stale editions, private fields, unsupported links and false quiet fail',()=>{
  for (const mutate of [
    d=>d.developments[0].summary+=' changed', d=>d.storylines.shift(),
    d=>d.briefs.at(-1).coverageDate='2026-12-15', d=>d.briefs.at(-1).researchStatus='failed',
    d=>d.briefs.at(-1).quiet=true, d=>d.briefs.at(-1).internalNotes='private',
    d=>d.storylines[0].relatedContent[0].url='https://evil.example',
    d=>d.developments[0].claims[0].sourceIndexes=[999]
  ]) {const d=next();mutate(d);assert.throws(()=>appendOnly(baseline(),d,catalogue,now));}
});
function fake(overrides={}) {
  const owner='owner',repo='repo',base='a'.repeat(40),head='b'.repeat(40);
  process.env.BASE_SHA=base;process.env.HEAD_SHA=head;process.env.EDITION_BRANCH='edition/2026-12-16';
  const pr={number:1,state:'open',draft:false,base:{sha:base},head:{sha:head,repo:{full_name:owner+'/'+repo}},user:{login:'aiforbb-signals-publisher[bot]',type:'Bot'}};
  let merges=0;
  const files=async()=>{},checks=async()=>{};
  const github={rest:{pulls:{list:async()=>({data:[pr]}),get:async()=>({data:{...pr,...overrides.pr}}),listFiles:files,merge:async args=>{assert.equal(args.sha,head);merges++;return{data:{merged:true}};}},git:{getRef:async()=>({data:{object:{sha:overrides.base||base}}})},checks:{listForRef:checks}},paginate:async fn=>fn===files?(overrides.files||[{filename:'published/intelligence.json',status:'modified'}]):(overrides.checks||[{name:'Signals validation',app:{slug:'github-actions'},status:'completed',conclusion:'success'}])};
  const summary={addHeading(){return this;},addLink(){return this;},async write(){}};
  return {args:{github,context:{repo:{owner,repo},ref:'refs/heads/main'},core:{summary},wait:async()=>{}},merges:()=>merges};
}
test('app merges only passing exact-head data PR',async()=>{const f=fake();await publish(f.args);assert.equal(f.merges(),1);});
test('changed base/head, human PR, executable files and failed/missing CI never merge',async()=>{
  for(const overrides of [{base:'c'.repeat(40)},{pr:{head:{sha:'c'.repeat(40),repo:{full_name:'owner/repo'}}}},{pr:{user:{login:'owner',type:'User'}}},{files:[{filename:'scripts/publish.js',status:'modified'}]},{checks:[]},{checks:[{name:'Signals validation',app:{slug:'github-actions'},status:'completed',conclusion:'failure'}]}]) {const f=fake(overrides);await assert.rejects(publish(f.args));assert.equal(f.merges(),0);}
});
