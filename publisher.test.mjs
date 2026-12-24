import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pins,review,repo} from './delivery.mjs';

// Run the real publisher with a closed set of in-memory API responses, never a network.
async function simulate(variation='ok') {
  const env=process.env;
  const savedFetch=globalThis.fetch;
  const calls=[];
  const heads={main:'control','prerelease/0.15.x':pins.base,'codex/work-317':pins.work};
  const commits={
    [pins.base]:{tree:{sha:'base-tree'}},
    [pins.seed]:{tree:{sha:'seed-tree'},parents:[{sha:pins.base}]},
    [pins.work]:{tree:{sha:'work-tree'},parents:[{sha:pins.seed}]}
  };
  const tree=sha=>({sha,truncated:false,tree:[
    {path:'.github',mode:'040000',type:'tree',sha:'protected'},
    {path:'package.json',mode:'100644',type:'blob',size:100,sha:sha==='seed-tree'?'original':pins.manifest}
  ]});
  let overlay,pr;
  async function request(path,method,body){
    if(method==='GET'){
      if(path.startsWith('git/ref/heads/')) return {object:{sha:heads[path.slice('git/ref/heads/'.length)]}};
      if(path.startsWith('git/commits/')){
        const sha=path.slice(12);
        assert.ok(commits[sha]);
        return {sha,...commits[sha]};
      }
      if(path.startsWith('git/trees/'))return tree(path.slice(10));
    }
    if(method==='POST'){
      if(path==='git/trees'){
        overlay=body;
        return {sha:variation==='bad-tree'?'other':pins.reviewTree};
      }
      if(path==='git/commits'){
        assert.equal(body.tree,pins.reviewTree);
        return {sha:'snapshot',tree:{sha:body.tree},parents:body.parents.map(sha=>({sha}))};
      }
      if(path==='git/refs'){
        assert.equal(body.ref,'refs/heads/'+review);
        heads[review]=body.sha;
        return {};
      }
      if(path==='pulls'){
        pr=body;
        return {html_url:'local-fixture',head:{sha:heads[review]},base:{sha:pins.base},draft:body.draft,user:{login:'fixture'}};
      }
    }
    assert.fail('unexpected request '+method+' '+path);
  }
  try{
    process.env={...env,APP_TOKEN:'fake',EXPECTED:pins.work,GITHUB_SHA:'control',GITHUB_RUN_ID:'317',
      HOLD:'false',GITHUB_REPOSITORY:repo,GITHUB_EVENT_NAME:'workflow_run'};
    globalThis.fetch=async (url,{method,body,redirect})=>{
      const prefix='https://api.github.com/repos/'+repo+'/';
      assert.ok(url.startsWith(prefix));
      assert.equal(redirect,'error');
      const path=url.slice(prefix.length);
      calls.push(method+' '+path);
      if(method==='PATCH'||method==='DELETE'){
        assert.equal(path,'git/refs/heads/'+review);
        if(variation==='no-protection')return Response.json({},{status:200});
        if(variation==='moving-source')heads['codex/work-317']='moved';
        if(variation==='moving-target')heads['prerelease/0.15.x']='moved';
        return Response.json({message:'Repository rule violations found'},{status:422});
      }
      return Response.json(await request(path,method,body && JSON.parse(body)));
    };
    const run=import('./publish.mjs?case='+variation);
    if(variation==='ok'){
      await run;
      assert.deepEqual(overlay,{base_tree:'base-tree',tree:[{path:'package.json',mode:'100644',type:'blob',sha:pins.manifest}]});
      assert.equal(pr.draft,true);
      assert.equal(pr.base,'prerelease/0.15.x');
      assert.equal(pr.head,review);
      assert.equal(calls.filter(c=>c==='POST pulls').length,1);
    }else{
      await assert.rejects(run,{name:'AssertionError'});
      assert.ok(!calls.includes('POST pulls'));
      if(variation==='bad-tree')assert.ok(!calls.includes('POST git/refs'));
    }
  }finally{
    globalThis.fetch=savedFetch;
    process.env=env;
  }
}
for(const name of ['ok','bad-tree','moving-source','moving-target','no-protection']){
  test('publisher API '+name,()=>simulate(name));
}
