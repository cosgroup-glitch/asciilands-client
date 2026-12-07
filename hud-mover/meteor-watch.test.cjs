const test=require('node:test'),assert=require('node:assert/strict');
const {fallRecord,meteor,createBook,sanitize,distance}=require('./meteor-watch.js');
const now=Date.UTC(2026,10,28,15),ctx={realm:'na',zone:'explore-p1-m2',pose:{x:1,y:2}};
test('empty resource records and legacy depleted history are not proof of an available meteor',()=>{
  const b=createBook(),n={id:'empty',kind:'ore',harvest_item:'star_iron',x:1,y:2,remaining:0};
  b.scan([n],{...ctx,zoneName:'Pitchpine Taiga'},{},now);
  assert.equal(b.book.deposits[0].everAvailable,false);assert.equal(b.book.deposits[0].zoneName,'Pitchpine Taiga');
  const old={...b.book.deposits[0]};delete old.everAvailable;assert.equal(sanitize({deposits:[old]}).deposits[0].everAvailable,null);
  assert.equal(sanitize({deposits:[{...old,alertAt:now}]}).deposits[0].everAvailable,true,'positive-deposit alert is prior availability evidence');
  b.scan([{...n,remaining:3}],ctx,{},now+1000);assert.equal(b.book.deposits[0].everAvailable,true);
  b.scan([n],ctx,{},now+2000);assert.equal(b.book.deposits[0].everAvailable,true,'verified history survives depletion');
});
test('server-provided crumble deadline is distinct from next-fall forecasts; region names remain readable',()=>{
  const {crumbleText,regionLabel}=require('./meteor-watch.js'),b=createBook();
  b.scan([{id:'m',harvest_item:'star_iron',x:1,y:2,remaining:3,max_remaining:6,meteor_size:'great',meteor_crumble_ms:now+3661000,dig_progress:.4}],ctx,{},now);
  const row=b.book.deposits[0];assert.equal(crumbleText(row,now),'Crumble in 1h 1m 1s');
  assert.match(crumbleText(row,now+4000000),/deadline passed/);assert.equal(row.depleted,false,'deadline alone never infers depletion');
  assert.equal(crumbleText({},now),'Crumble timer not provided');assert.equal(createBook(b.book).book.deposits[0].digProgress,.4);
  assert.equal(regionLabel('explore-p26-m33','Pitchpine Taiga'),'Pitchpine Taiga (explore-p26-m33)');
  assert.match(regionLabel('unmapped',''),/name unavailable/);
});
test('available deposit discoveries and arrival alerts stay unread across restart until reviewed',()=>{
  const {pendingAlerts}=require('./meteor-watch.js'),b=createBook();
  const n={id:'meteor-a',harvest_item:'star_iron',x:1,y:2,remaining:3};
  b.scan([n,{...n,id:'old-empty',remaining:0}],ctx,{},now);
  assert.equal(pendingAlerts(b.book,'na').length,1,'an already-depleted first sighting is not a live arrival');
  b.notice({kind:'meteorite_hint',key:'fall',direction:'west'},ctx,now+1000);
  const restored=createBook(b.book);assert.equal(pendingAlerts(restored.book,'na').length,2);
  restored.scan([{...n,remaining:0}],ctx,{},now+2000);assert.equal(pendingAlerts(restored.book,'na').length,2,'depletion does not silently acknowledge an alert');
  restored.book.readAt.na=now+2000;assert.equal(pendingAlerts(createBook(restored.book).book,'na').length,0);
  assert.equal(pendingAlerts(b.book,'eu').length,0);
});
test('Star Sap notices and loaded primary resources retain their type across restart without guessing tree identity',()=>{
  const {resourceType}=require('./meteor-watch.js'),b=createBook();
  const row=b.notice({kind:'sky',arrival:'star_sap',key:'sap-1',direction:'here',x:50,y:60},ctx,now);
  assert.equal(row.type,'star_sap');assert.equal(row.position,null);
  assert.equal(b.notice({kind:'sky',arrival:'comet_dust',key:'other'},ctx,now),null);
  assert.equal(resourceType({kind:'wood',rare_item:'star_sap',name:'Glowing tree'}),null);
  const n={id:'sap-tree',kind:'wood',harvest_item:'star_sap',remaining:1,x:10,y:20};
  assert.equal(b.scan([n],ctx,{},now).active[0].type,'star_sap');
  const restored=createBook(b.book);assert.equal(restored.book.falls[0].type,'star_sap');assert.equal(restored.book.deposits[0].type,'star_sap');
  restored.scan([{...n,remaining:0}],ctx,{},now+1000);assert.equal(restored.book.deposits[0].depleted,true);
});
test('meteor notices preserve observation origin, omit identities and never turn distant hints into exact positions',()=>{
  const hint=fallRecord({kind:'meteorite_hint',key:'fall-1',direction:'northeast',size:'great',x:99,y:88,player:'PRIVATE',token:'SECRET'},ctx,now);
  assert.equal(hint.position,null);assert.deepEqual(hint.observer,{x:1,y:2});assert.equal(hint.observerZone,ctx.zone);assert.equal(hint.receivedAt,now);assert.equal(hint.local,false);
  assert.doesNotMatch(JSON.stringify(hint),/PRIVATE|SECRET|player|token/);
  assert.deepEqual(fallRecord({kind:'meteorite',key:'old',x:3,y:4},ctx,now).position,{x:3,y:4});
  assert.equal(fallRecord({kind:'apex_defeat',key:'boss'},ctx,now),null);
  assert.equal(fallRecord({kind:'meteorite',key:'bad',direction:'<script>'},ctx,now).direction,'unknown');
});
test('notice replay deduplicates in a realm and observer region; bounded restore keeps only selected fields',()=>{
  const b=createBook(),n={kind:'meteorite',key:'same',direction:'west'};
  assert(b.notice(n,ctx,now));assert.equal(b.notice(n,ctx,now+1000),null);
  assert(b.notice(n,{...ctx,realm:'eu'},now));assert(b.notice(n,{...ctx,zone:'elsewhere'},now));
  for(let i=0;i<160;i++)b.notice({...n,key:'notice-'+i},ctx,now+i);
  assert.equal(b.book.falls.length,150);const restored=createBook(b.book);assert.equal(restored.notice({...n,key:'notice-159'},ctx,now),null);
  assert.equal(sanitize({falls:[{realm:{},local:true,key:'x',observerZone:'zone',receivedAt:now}]}).falls.length,0);
});
test('loaded meteor positions are scoped, depletion needs explicit evidence, and ordinary ore bonus drops are excluded',()=>{
  const b=createBook(),n={id:'meteor-a',kind:'ore',harvest_item:'star_iron',x:10,y:20,remaining:3,meteor_size:'stone'};
  assert(meteor(n));assert(!meteor({kind:'iron_ore',rare_item:'star_iron'}));
  assert(meteor({kind:'ore',harvest_item:'mystery'},{mystery:{label:'Star Iron'}}));
  assert.equal(b.scan([n],ctx,{},now).active.length,1);assert.equal(b.book.deposits.length,1);
  b.scan([],ctx,{},now+1000);assert.equal(b.book.deposits[0].depleted,false);
  b.scan([{...n,remaining:0}],ctx,{},now+2000);assert.equal(b.book.deposits[0].depleted,true);
  b.scan([n],{...ctx,realm:'eu'}, {},now+3000);assert.equal(b.book.deposits.length,2);
  b.scan([{...n,x:11}],ctx,{},now+4000);assert.equal(b.book.deposits.length,3);
  assert.equal(distance({x:4,y:6},{x:1,y:2}),5);assert.equal(distance(n,null),null);
});
