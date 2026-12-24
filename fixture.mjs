// Maintainer-only local builder. Creates Git objects, never updates a branch.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { strict as assert } from 'node:assert';

const base = 'ca5f77ecdd90bf5befade869ebbf807f70725b24';
const path = '.github/workflows/delivery.yml';
const root = new URL('.', import.meta.url);
const tmp = resolve(execFileSync('git', ['rev-parse','--show-toplevel'], {cwd:root, encoding:'utf8'}).trim(), '.tmp');
mkdirSync(tmp, {recursive:true});
const dir = mkdtempSync(join(tmp,'fixture-'));
const env = {...process.env, GIT_INDEX_FILE:join(dir,'index'), GIT_NO_REPLACE_OBJECTS:'1'};
for (const role of ['AUTHOR','COMMITTER']) {
  env['GIT_'+role+'_NAME']='Fixture';
  env['GIT_'+role+'_EMAIL']='fixture@example.invalid';
  env['GIT_'+role+'_DATE']='1798120800 +0000';
}
function git(args, input) {
  return execFileSync('git', args, {cwd:root, env, input, encoding:'utf8'}).trimEnd();
}
function change(parent, file, sha, message) {
  git(['read-tree',parent]);
  git(['update-index','--add','--cacheinfo','100644',sha,file]);
  const tree=git(['write-tree']);
  const commit=git(['commit-tree',tree,'-p',parent],message+'\n');
  assert.equal(git(['diff','--name-only',parent,commit]),file);
  return {commit,tree};
}
try {
  const signal = git(['hash-object','-w','--path='+path,path]);
  const seed = change(base,path,signal,'test: seed trusted delivery notification for 317');
  const original = git(['show',base+':package.json']);
  const text = original.replace('VS Code multi-root workspaces."','VS Code multi-root workspaces. (desktop-off Cloud sandbox 317)"');
  assert.notEqual(text,original);
  const manifest = git(['hash-object','-w','--stdin'],text+'\n');
  const work = change(seed.commit,'package.json',manifest,'test: deliver pinned sandbox fixture 317');
  const clean = change(base,'package.json',manifest,'test: verify review tree 317');
  console.log(JSON.stringify({base,signal,seed:seed.commit,work:work.commit,manifest,reviewTree:clean.tree},null,2));
} finally {
  rmSync(dir,{recursive:true});
}
