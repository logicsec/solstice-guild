import assert from 'node:assert/strict';
import test from 'node:test';
import {modelAsset} from '../src/model-assets.js';

test('sandbox viewer gets only approved model files',async()=>{
  const root='/modelviewer/v2/classicplus/';
  for(const name of ['meta/character/2.json','meta/armor/1/151.json','textures/21.webp','m2/1.m2']){
    let target;
    const response=await modelAsset(root+name,async(url,options)=>{
      target=url;
      assert.equal(options.redirect,'error');
      return new Response('asset');
    });
    assert.equal(target,'https://wow.zamimg.com/modelviewer/classicplus/'+name);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),'null');
    assert.equal(await response.text(),'asset');
  }
  for(const name of ['meta/foo/1.json','https://example.org','meta/character/../1.json','textures/1.js']){
    assert.equal((await modelAsset(root+name,()=>assert.fail())).status,404);
  }
  assert.equal((await modelAsset(root+'textures/1.webp',()=>new Response('error',{headers:{'Content-Type':'text/html'}}))).status,502);
});
