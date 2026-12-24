import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './validate.mjs';

function fixture() {
  const base = {sha:'b', tree:{sha:'orig'}};
  const head = {parents:[{sha:'b'}], tree:{sha:'new'}};
  const original = {sha:'orig', truncated:false, tree:[{path:'.github', type:'tree', mode:'040000', sha:'workflows'}]};
  original.tree.push({path:'package.json', type:'blob', mode:'100644', sha:'old', size:24});
  const candidate = structuredClone(original);
  candidate.sha = 'new';
  candidate.tree[1].sha = 'modified';
  return [base, head, original, candidate];
}
test('allow only the sandbox manifest change', () => assert.equal(validate(...fixture()), 'new'));
for (const [name, change] of [
  ['changed workflow subtree', c => c.tree[0].sha = 'edited'],
  ['deleted workflow subtree', c => c.tree.shift()],
  ['symbolic link', c => c.tree[1].mode = '120000'],
  ['missing manifest', c => c.tree.pop()],
  ['unchanged manifest', c => c.tree[1].sha = 'old'],
  ['oversized manifest', c => c.tree[1].size = 1000000],
  ['incomplete', c => c.truncated = true],
  ['wrong tree', c => c.sha = 'other'],
  ['extra file', c => c.tree.push({path:'extra'})],
  ['stale source', (c,h) => h.parents[0].sha = 'stale']
]) test('reject ' + name, () => {
  const args = fixture();
  change(args[3], args[1]);
  assert.throws(() => validate(...args));
});

import { checkTarget } from './validate.mjs';
test('refuse a moving target', () => {
  checkTarget('a','a');
  assert.throws(() => checkTarget('a','b'), /target moved/);
});

import { readFileSync } from 'node:fs';
test('publisher stays in the automatic replication sandbox', () => {
  const file = p => readFileSync(new URL(p, import.meta.url), 'utf8');
  const workflow = file('.github/workflows/publisher.yml');
  assert.ok(workflow.includes("github.repository_id == '1509998741'"));
  assert.ok(workflow.includes("github.ref == 'refs/heads/main'"));
  const publisher = file('publish.mjs');
  assert.ok(publisher.includes("const repo = 'glitchwerks-sandbox/agent-probe-auto-317'"));
  assert.ok(publisher.includes('assert.equal(process.env.GITHUB_REPOSITORY, repo)'));
  assert.ok(publisher.includes("const source = 'codex/work-317'"));
  assert.ok(publisher.includes("const target = 'prerelease/0.15.x'"));
});
