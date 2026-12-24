import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pins,repo,review,checkDelivery,checkHeads} from './delivery.mjs';
import {validate} from './validate.mjs';

const {READ_TOKEN,GITHUB_EVENT_PATH,GITHUB_REPOSITORY,GITHUB_SHA,GITHUB_REF,GITHUB_RUN_ATTEMPT}=process.env;
assert.equal(GITHUB_REPOSITORY,repo);
assert.equal(GITHUB_REF,'refs/heads/main');
assert.equal(GITHUB_RUN_ATTEMPT,'1');
assert.ok(READ_TOKEN);
async function get(path) {
  const response=await fetch('https://api.github.com/repos/'+repo+'/'+path,{
    redirect:'error',headers:{Authorization:'Bearer '+READ_TOKEN}
  });
  if(!response.ok) throw new Error(path+' '+response.status);
  return response.json();
}
const event=JSON.parse(readFileSync(GITHUB_EVENT_PATH,'utf8'));
checkDelivery(event,await get('actions/workflows/delivery.yml'));
const tip=async name=>(await get('git/ref/heads/'+name)).object.sha;
checkHeads(GITHUB_SHA,...await Promise.all([
  tip('main'),tip('prerelease/0.15.x'),tip('codex/work-317'),get('git/matching-refs/heads/'+review)
]));
// Compare the complete seed against the base. The only addition must be the trusted notifier.
const [original,seed,work]=await Promise.all([pins.base,pins.seed,pins.work].map(sha=>get('git/commits/'+sha)));
assert.equal(original.sha,pins.base);
assert.equal(seed.sha,pins.seed);
assert.deepEqual(seed.parents.map(p=>p.sha),[pins.base]);
assert.equal(work.sha,pins.work);
const [before,after,source,candidate,signal]=await Promise.all([
  ...[original,seed].map(c=>get('git/trees/'+c.tree.sha+'?recursive=1')),
  ...[seed,work].map(c=>get('git/trees/'+c.tree.sha)),
  get('contents/.github/workflows/delivery.yml?ref='+GITHUB_SHA)
]);
assert.equal(signal.sha,pins.signal);
for(const t of [before,after]) assert.equal(t.truncated,false);
const files=t=>t.tree.filter(e=>e.type!=='tree').map(e=>[e.path,e.mode,e.type,e.sha]);
const path='.github/workflows/delivery.yml';
assert.deepEqual(files(after).filter(e=>e[0]===path),[[path,'100644','blob',pins.signal]]);
assert.deepEqual(files(after).filter(e=>e[0]!==path),files(before));
validate(seed,work,source,candidate);
assert.equal(candidate.tree.find(e=>e.path==='package.json').sha,pins.manifest);
console.log('Verified delivery',pins.work,'base',pins.base,'control',GITHUB_SHA);
