'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {runNetworkCheck}=require('../network-check.cjs');
test('connection comparison uses fixed public endpoints across both stacks without credentials or game actions',async()=>{
  const requests=[];const fetcher=async(url,options)=>{requests.push(url);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.ok(options.signal);return {status:200,ok:true,text:async()=> 'SECRET'};};
  const result=await runNetworkCheck({realm:'na',chromiumFetch:fetcher,nodeFetch:fetcher});
  assert.equal(result.samples.length,8);assert.equal(new Set(requests).size,2);assert.equal(result.samples.every(s=>s.status===200),true);assert.equal(JSON.stringify(result).includes('SECRET'),false);
});
test('comparison distinguishes failed Node requests from successful Chromium requests and rejects arbitrary realms',async()=>{
  const result=await runNetworkCheck({realm:'https://evil.test',chromiumFetch:async()=>({status:200,ok:true,text:async()=>''}),nodeFetch:async()=>{throw Object.assign(Error('SECRET'),{cause:{code:'ECONNRESET'}});}});
  assert.equal(result.realm,'unknown');assert.equal(result.samples.length,4);assert.equal(result.samples.filter(s=>s.error==='ECONNRESET').length,2);assert.equal(JSON.stringify(result).includes('SECRET'),false);
});
