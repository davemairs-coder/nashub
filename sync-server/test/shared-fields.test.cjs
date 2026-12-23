'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

async function server(){
  const {default:worker}=await import('../worker.js');
  const records=new Map();
  const env={VAPID_PUBLIC_KEY:'test',SYNC_KV:{get:async key=>records.get(key),put:async (k,v)=>records.set(k,v),delete:async k=>records.delete(k)}};
  async function request(path,body,token,method,device="test-device"){
    const options={method:method||(body===undefined?'GET':'POST'),body:JSON.stringify(body),
      headers:token?{Authorization:'Bearer '+token,'X-Device-Id':device}:device==='test-device'?{}:{'X-Device-Id':device}};
    return worker.fetch(new Request('https://sync.test'+path,options),env,{});
  }
  return {records,request};
}
const apps=[
  {id:'tv',name:'TV',address:'nas',port:8096,username:'private',password:'private',apiKey:'private',
    notes:'private',nested:{key:'private'},emoji:{secret:'private'},favorite:true},
  {id:'__nashub_settings__',settings:{tsHost:'away.test',jellyfinKey:'private',
    groups:[{id:'media',name:'TV',notes:'private'}]}}
];
test('worker filters old client fields on create, read, publish, snapshot, restore and short shares',async()=>{
  const {records,request}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code,key='group:'+code;
  assert.doesNotMatch(records.get(key),/private|favorite/);
  const legacy={...JSON.parse(records.get(key)),apps};
  records.set(key,JSON.stringify(legacy));
  assert.doesNotMatch(await (await request(path)).text(),/private|favorite/);
  assert.equal((await request(path+'/publish',{apps,baseVersion:1},adminToken)).status,200);
  const snapshot='gver:'+code+':000001';
  assert.doesNotMatch(records.get(snapshot),/private|favorite/);
  assert.doesNotMatch(records.get(key),/private|favorite/);
  records.set(snapshot,JSON.stringify({apps}));
  assert.equal((await request(path+'/restore',{version:1},adminToken)).status,200);
  assert.doesNotMatch(records.get(key),/private|favorite/);
  const restored=JSON.parse(records.get(key)).apps;
  assert.equal(restored[0].port,'8096');
  assert.equal(restored[1].settings.groups[0].name,'TV');
  const share=await (await request('/share',{apps})).json();
  const shared=records.get('share:'+share.code);
  assert.doesNotMatch(shared,/private|favorite|away.test/);
  assert.equal(JSON.parse(shared).apps.length,1);
});

test('worker refuses malformed catalogs without publishing removals',async()=>{
  const {request,records}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const prev=records.get('group:'+code);
  for(const body of [null,[],{apps:[apps[0],apps[0]]},{apps:[{id:'tv',address:'https://name:password@nas'}]}]){
    for(const path of ['/share','/sync/create','/sync/'+code+'/publish']){
      assert.equal((await request(path,body,adminToken)).status,400);
    }
    assert.equal(records.get('group:'+code),prev);
  }
  assert.equal((await request('/backup',null)).status,400);
});

test('an interrupted snapshot does not publish a replacement or return storage details',async()=>{
  const {request,records}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const before=records.get('group:'+code);
  records.set=()=>{throw Error('private storage details');};
  const response=await request('/sync/'+code+'/publish',{apps:[]},adminToken);
  assert.equal(response.status,500);
  assert.doesNotMatch(await response.text(),/private/);
  assert.equal(records.get('group:'+code),before);
});

test('duplicate IDs in storage cannot block a clean publish or restore',async()=>{
  const {records,request}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code,key='group:'+code;
  for(const action of ['publish','restore']){
    const group=JSON.parse(records.get(key));
    group.apps=[apps[0],apps[0]];
    records.set(key,JSON.stringify(group));
    assert.equal((await request(path)).status,422);
    const body=action==='publish'?{apps,baseVersion:group.version}:{version:2};
    assert.equal((await request(path+'/'+action,body,adminToken)).status,200);
    const read=await request(path);
    assert.equal(read.status,200);
    const data=await read.json();
    assert.equal(data.version,group.version+1);
    assert.equal(data.apps[0].id,'tv');
    assert.equal(records.has('gver:'+code+':'+String(group.version).padStart(6,'0')),false);
    if(action==='publish')assert.equal((await request(path+'/publish',{apps},adminToken)).status,200);
  }
});

test('async route failures reach the worker log and return a generic response',async t=>{
  const {records,request}=await server();
  const log=t.mock.method(console,'error',()=>{});
  records.get=async()=>{throw Error('Storage unavailable');};
  for(const path of ['/sync/ABC-DEF/history','/backup/ABCDEFGHJK']){
    const response=await request(path,undefined,'private');
    assert.equal(response.status,500);
    assert.deepEqual(await response.json(),{error:'Internal server error'});
  }
  assert.equal(log.mock.calls.length,2);
  assert.match(log.mock.calls[0].arguments.join(' '),/Storage unavailable/);
});

test('all worker routes that read JSON reject null and arrays before making changes',async()=>{
  const {request,records}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code+'/';
  const {agentToken}=await (await request(path+'nas-token',{},adminToken)).json();
  const before=new Map(records);
  for(const endpoint of ['restore','member-role','transfer/claim','recover','alerts/subscribe','alerts/prefs','speed','nas']){
    for(const body of [null,[],false]){
      const res=await request(path+endpoint,body,endpoint==='nas'?agentToken:adminToken);
      assert.equal(res.status,400,endpoint);
      assert.deepEqual(records,before);
    }
  }
});

test('only the latest unexpired transfer works once, including overlapping claims and cancellation',async()=>{
  const {request,records}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code+'/transfer';
  const start=async()=> (await request(path,{},adminToken)).json();
  const claim=t=>request(path+'/claim',{claimCode:t.claimCode});
  const old=await start(),cancel=await start();
  assert.equal((await claim(old)).status,403);
  await request(path,undefined,adminToken,'DELETE');
  assert.equal((await claim(cancel)).status,403);
  const expired=await start(),key='xfer:'+code;
  records.set(key,JSON.stringify({...JSON.parse(records.get(key)),expires:1}));
  assert.equal((await claim(expired)).status,403);
  const valid=await start();
  assert.deepEqual((await Promise.all([claim(valid),claim(valid)])).map(r=>r.status),[200,403]);
  assert.equal((await request(path,{},adminToken)).status,403);
  assert.equal((await request('/sync/'+code+'/publish',{apps},adminToken)).status,403);
});
test('recovery needs a member and reliable activity dates at least seven days old',async()=>{
  const {request,records}=await server();
  const {code}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code,key='group:'+code;
  const {memberToken}=await (await request(path,undefined,null,'GET','phone')).json();
  const owner=JSON.parse(records.get(key)),seven=new Date(Date.now()-7*86400000).toISOString();
  const recover=(deviceId='phone')=>request(path+'/recover',{deviceId,memberToken});
  for(const updated of [undefined,null,'invalid',new Date(Date.now()+10000).toISOString(),owner.updated]){
    records.set(key,JSON.stringify({...owner,created:seven,updated}));
    assert.equal((await recover()).status,403);
    assert.equal((await (await request(path+'/recover')).json()).memberRecoveryAvailable,false);
  }
  records.set(key,JSON.stringify({...owner,created:seven,updated:seven}));
  assert.equal((await recover('other')).status,403);
  assert.equal((await recover()).status,200);
  assert.equal((await recover()).status,403);
});
test('interleaved joins, editor revocation and simultaneous publishes preserve roster and revisions',async()=>{
  const {request,records}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code,group=()=>JSON.parse(records.get('group:'+code));
  const [first]=await Promise.all(['phone','tablet'].map(id=>request(path,undefined,null,'GET',id)));
  const {memberToken}=await first.json();
  assert.deepEqual(group().roster,['phone','tablet']);
  const role=r=>request(path+'/member-role',{deviceId:'phone',role:r},adminToken);
  const publish=(token,device='phone',name='First')=>request(path+'/publish',{apps:[{id:'tv',name}],baseVersion:1},token,'POST',device);
  assert.equal((await publish(memberToken)).status,403);
  assert.equal((await role('unknown')).status,400);
  await role('editor');
  assert.equal((await publish(memberToken,'tablet')).status,403);
  const out=await Promise.all([publish(memberToken),publish(adminToken,'tablet','Second')]);
  assert.deepEqual(out.map(r=>r.status),[200,409]);
  assert.equal((await publish(memberToken)).status,200);
  assert.equal(group().version,2);
  await role('viewer');
  assert.equal((await publish(memberToken)).status,403);
  for(const baseVersion of ['bad',-1,1.2])assert.equal((await request(path+'/publish',{apps,baseVersion},adminToken)).status,400);
  records.delete('group:'+code);
  records.set('nas:'+code,JSON.stringify({present:true}));
  for(const suffix of ['/nas','/history','/speed','/alerts'])assert.equal((await request(path+suffix,undefined,adminToken)).status,404);
});
test('backup retains the previous encrypted copy through replacement and retry',async()=>{
  const {request}=await server();
  const blob={v:1,salt:'A'.repeat(24),iv:'B'.repeat(16),ct:'C'.repeat(32)};
  const {id,writeToken}=await (await request('/backup',{blob})).json();
  const change={id,blob:{...blob,ct:'D'.repeat(32)}};
  assert.equal((await request('/backup',change,'other')).status,403);
  for(let i=0;i<2;i++)assert.equal((await request('/backup',change,writeToken)).status,200);
  const saved=await (await request('/backup/'+id)).json();
  assert.deepEqual(saved.previous,blob);
  assert.deepEqual(saved.blob,change.blob);
});
test('oversized requests, malformed settings and expired links never become usable setups',async()=>{
  const {request,records}=await server();
  for(const bad of [{name:[]},{apps:[{id:'tv',port:70000}]},{apps:[{id:'tv',protocol:'ftp'}]},
    {apps:[{...apps[1],settings:{groups:[null]}}]},{apps:[{id:'tv',address:'ftp://bad.test'}]}]){
    assert.equal((await request('/sync/create',bad)).status,400);
  }
  assert.equal((await request('/sync/create',{name:'x'.repeat(1048576)})).status,413);
  records.set('share:ABCDEF',JSON.stringify({expires:'2001-01-01',apps}));
  assert.equal((await request('/share/ABCDEF')).status,404);
  for(const path of ['/share/GHJKLM','/backup/ABCDEFGHJK']){
    for(let i=0;i<20;i++)assert.equal((await request(path)).status,404);
    assert.equal((await request(path)).status,429);
  }
});
test('authenticated owner polls prevent recovery and other devices cannot spoof owner activity',async()=>{
  const {request,records}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code,key='group:'+code;
  const old=new Date(Date.now()-9*86400000).toISOString();
  records.set(key,JSON.stringify({...JSON.parse(records.get(key)),updated:old,created:old}));
  await request(path,undefined,'wrong');
  assert.equal((await (await request(path+'/recover')).json()).memberRecoveryAvailable,true);
  await request(path,undefined,adminToken);
  assert.equal((await (await request(path+'/recover')).json()).memberRecoveryAvailable,false);
});

test('editor named admin cannot postpone recovery, but owner publishes and restores do',async()=>{
  const {request,records}=await server();
  const {code,adminToken}=await (await request('/sync/create',{apps})).json();
  const path='/sync/'+code,key='group:'+code,member='member:'+code+':phone';
  const {memberToken}=await (await request(path,undefined,null,'GET','phone')).json();
  records.set(member,JSON.stringify({...JSON.parse(records.get(member)),role:'editor',deviceName:'admin'}));
  const old=new Date(Date.now()-9*86400000).toISOString();
  const original={...JSON.parse(records.get(key)),created:old,updated:old};
  const available=async()=> (await (await request(path+'/recover')).json()).memberRecoveryAvailable;
  const publish=token=>request(path+'/publish',{apps},token,'POST','phone');
  records.set(key,JSON.stringify(original));
  for(let i=0;i<2;i++){
    assert.equal((await publish(memberToken)).status,200);
    assert.equal(await available(),true);
  }
  const idle=records.get(key);
  assert.equal((await request(path+'/recover',{deviceId:'phone',memberToken})).status,200);
  for(const action of ['publish','restore']){
    records.set(key,idle);
    const result=action==='publish'?await publish(adminToken):await request(path+'/restore',{version:1},adminToken);
    assert.equal(result.status,200);
    const group=JSON.parse(records.get(key));
    assert.equal(group.memberPublished,undefined);
    assert.equal(group.lastAdminAt,group.updated);
    assert.equal(await available(),false);
    await publish(memberToken);
    assert.equal(await available(),false);
  }
  records.set(key,JSON.stringify({...original,updated:new Date().toISOString()}));
  await publish(memberToken);
  assert.equal(await available(),false);
  records.set(key,JSON.stringify({...original,memberPublished:true,created:undefined,lastAdminAt:undefined}));
  assert.equal(await available(),false);
});
