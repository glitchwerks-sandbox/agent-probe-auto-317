import assert from 'node:assert/strict';

// This one-use sandbox assignment is reviewed on main. No worker-controlled inputs.
export const pins = Object.freeze({
  "base": "ca5f77ecdd90bf5befade869ebbf807f70725b24",
  "signal": "5e8c2c42467c0dbe29bdfee69797ab4da5eead10",
  "seed": "d61f504a2941c8f5f529d142c93af0bb466f7138",
  "work": "2d79d40f180d527cb54528d22c4d8b7d41454f94",
  "manifest": "eb98dce6aeeb3579fd07a2ddcedbc9825bfed0a6",
  "reviewTree": "1941ccb1c91da971e5161d05fcc16ecdc17b7009"
});
export const review = 'codex/review-317-' + pins.work;
export const repo = 'glitchwerks-sandbox/agent-probe-auto-317';
const id=1509998741;
export function checkDelivery(event,workflow) {
  const run=event.workflow_run;
  assert.equal(event.action,'completed');
  for (const r of [event.repository, run.head_repository]) {
    assert.equal(r.id,id);
    assert.equal(r.full_name,repo);
  }
  assert.equal(workflow.path,'.github/workflows/delivery.yml');
  assert.equal(workflow.state,'active');
  assert.ok(Number.isSafeInteger(workflow.id));
  assert.equal(run.workflow_id,workflow.id);
  assert.equal(run.path,workflow.path);
  assert.equal(run.event,'push');
  assert.equal(run.conclusion,'success');
  assert.equal(run.run_attempt,1);
  assert.equal(run.actor.id,8533906);
  assert.equal(run.triggering_actor.id,8533906);
  assert.equal(run.head_branch,'codex/work-317');
  assert.equal(run.head_sha,pins.work);
}
export function checkHeads(expected,main,target,work,existing) {
  assert.equal(main,expected,'control moved');
  assert.equal(target,pins.base,'target moved');
  assert.equal(work,pins.work,'source moved');
  assert.deepEqual(existing,[],'review already reserved');
}
export function cleanTree(base_tree,sha) {
  assert.equal(sha,pins.manifest);
  return {base_tree,tree:[{path:'package.json',mode:'100644',type:'blob',sha}]};
}
