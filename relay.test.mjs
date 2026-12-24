import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pins, review, checkDelivery, checkHeads, cleanTree} from './delivery.mjs';

const repo = {id:1509998741, full_name:'glitchwerks-sandbox/agent-probe-auto-317'};
const workflow = {id:902, path:'.github/workflows/delivery.yml', state:'active'};
const actor = {id:8533906};
function event(){
  return {action:'completed',repository:repo,workflow_run:{
    head_repository:repo, workflow_id:workflow.id, path:workflow.path, head_branch:'codex/work-317',
    event:'push', actor, triggering_actor:actor, head_sha:pins.work,run_attempt:1,conclusion:'success'
  }};
}
test('accept only the pinned delivery and unchanged heads',()=>{
  checkDelivery(event(),workflow);
  checkHeads('a','a',pins.base,pins.work,[]);
});
for (const [field,value] of Object.entries({
  head_repository:{...repo,id:0},workflow_id:1,path:'other',event:'workflow_dispatch',actor:{id:1},
  triggering_actor:{id:1},head_branch:'other',head_sha:pins.seed,run_attempt:2,conclusion:'cancelled'
})) test('reject incorrect '+field,()=>{
  const data=event();
  data.workflow_run[field]=value;
  assert.throws(()=>checkDelivery(data,workflow));
});
test('reject wrong target, control, source, duplicate, or disabled workflow',()=>{
  assert.throws(()=>checkDelivery(event(),{...workflow,state:'disabled_manually'}));
  assert.throws(()=>checkDelivery({...event(),repository:{id:0}},workflow));
  for(const args of [['a','b',pins.base,pins.work,[]],['a','a','b',pins.work,[]],
    ['a','a',pins.base,pins.seed,[]],['a','a',pins.base,pins.work,[{ref:'refs/heads/'+review}]]]){
    assert.throws(()=>checkHeads(...args));
  }
});
test('build only a clean manifest overlay on the trusted original tree',()=>{
  const overlay=cleanTree('base',pins.manifest);
  assert.deepEqual(overlay,{base_tree:'base',tree:[{path:'package.json',mode:'100644',type:'blob',sha:pins.manifest}]});
  assert.throws(()=>cleanTree('base','changed'));
});
test('notification has no permissions, checkout or event interpolation',()=>{
  const text=readFileSync(new URL('.github/workflows/delivery.yml',import.meta.url),'utf8');
  assert.match(text,/permissions: \{\}/);
  assert.doesNotMatch(text,/uses:|secrets|\$\{\{/);
});
test('publisher uses only trusted control code and mints after validation',()=>{
  const text=readFileSync(new URL('.github/workflows/relay.yml',import.meta.url),'utf8');
  assert.match(text,/workflow_run:/);
  assert.match(text,/needs: inspect/);
  assert.doesNotMatch(text,/upload-artifact|download-artifact|actions\/cache|ref: .*head_sha|pull_request_target/);
  assert.equal(text.match(/id-token: write/g).length,1);
  assert.ok(text.indexOf('node inspect.mjs') < text.indexOf('uses: actions/create-github-app-token'));
  for(const [,sha] of text.matchAll(/uses: .*@(\S+)/g)) assert.match(sha,/^[0-9a-f]{40}$/);
});

test('reject replay of the gateway-only delivery after rotating to Cloud',()=>{
  const previous=event();
  previous.workflow_run.head_sha='d9a96c866610873cc5ddb23fbfb51312f38a4b31';
  assert.throws(()=>checkDelivery(previous,workflow));
  assert.throws(()=>cleanTree('base','81e5a3aba13ef982c192eac4cbfbac6545b848c5'));
});
