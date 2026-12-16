const test=require('node:test');
const assert=require('node:assert/strict');
const {check}=require('../scripts/check-consumers');
function fixture(mode='live',split=false){return async(url,options={})=>{
  const revision=(split&&url.includes('staging--')?'b':'a').repeat(64);
  return {ok:true,json:async()=>options.method==='POST'?{coverage:{feed:{mode,revision}},chunks:[{id:'test-edition'}]}:{feed:{mode,revision},briefs:[{id:'test-edition',coverageDate:'2026-12-16'}]}};
};}
test('production, staging and Teller must share the newly published live revision',async()=>{assert.equal((await check(fixture(),'a'.repeat(64))).length,2);await assert.rejects(check(fixture(),'b'.repeat(64)));await assert.rejects(check(fixture('build-snapshot')));await assert.rejects(check(fixture('live',true)));});
