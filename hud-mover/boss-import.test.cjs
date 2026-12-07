const assert=require('node:assert/strict');
const {parse,duration,mergeImports,pasteAndLoad}=require('./boss-import.js');
const {timerColor,elapsedTimer,displayTimer,deathZones}=require('./world-boss-map.js');
const now=Date.parse('2026-10-28T20:00:00Z'),hour=3600000;
const message=`[**🟢**](https://discord.com/assets/green.svg)**&#x20;Should be alive (8h+ since kill)**
**Sunward Briar Ashlands**, killed 15 hours ago **Cloudrest Whitefall Ashlands**, killed 13 hours ago **Silver Crow Ashlands**, killed 13 hours ago
[**🟡**](https://discord.com/assets/yellow.svg)**&#x20;Might be back (6 to 8h since kill)**
**Hearth Amber Ashlands**, certain in 50 minutes **Longshadow Briar Ashlands**, certain in an hour
[**🔴**](https://discord.com/assets/red.svg)**&#x20;Dead (under 6h since kill)**
**Hollowmere Hearth Ashlands**, back in 2 minutes **Redleaf Amber Ashlands**, back in an hour **Whitefall Alder Ashlands**, back in an hour **Longshadow Amber Ashlands**, back in 2 hours **Alder Moss Ashlands**, back in 3 hours **Raven Crow Ashlands**, back in 4 hours **Foxglove Silver Ashlands**, back in 4 hours **Drift Briar Ashlands**, back in 5 hours **Longshadow Elder Ashlands**, back in 5 hours`;
const result=parse(message,now,now);assert.equal(result.rows.length,14);assert.equal(result.warnings.length,0);
const named=name=>result.rows.find(row=>row.areaName===name);
assert.equal(elapsedTimer(named('Sunward Briar Ashlands'),now),'15:00:00');
assert.equal(elapsedTimer(named('Hearth Amber Ashlands'),now),'07:10:00');
assert.equal(elapsedTimer(named('Longshadow Briar Ashlands'),now),'07:00:00');
assert.equal(elapsedTimer(named('Hollowmere Hearth Ashlands'),now),'05:58:00');
assert.equal(elapsedTimer(named('Drift Briar Ashlands'),now),'01:00:00');
assert.equal(result.rows.filter(row=>timerColor(row,now)==='#55e879').length,3);
assert.equal(result.rows.filter(row=>timerColor(row,now)==='#ffd34d').length,2);
assert.equal(result.rows.filter(row=>timerColor(row,now)==='#ff5050').length,9);
for(const [hours,color] of [[5.999,'#ff5050'],[6,'#ffd34d'],[7.999,'#ffd34d'],[8,'#55e879'],[15,'#55e879']])assert.equal(timerColor({receivedAt:new Date(now-hours*hour).toISOString()},now),color);
assert.equal(duration('an hour'),hour);assert.equal(duration('1 hour and 30 minutes'),1.5*hour);
const clarified=parse(`Should be alive (8h+ since kill)
Hollowmere Hearth Ashlands, killed 9 hours ago
Might be back (6 to 8h since kill)
Hearth Amber Ashlands, certain in 2 hours Drift Briar Ashlands, certain in 2 hours Alder Moss Ashlands, certain in 2 hours
Dead (under 6h since kill)
Raven Crow Ashlands, back in 25 minutes Longshadow Elder Ashlands, back in 43 minutes Longshadow Briar Ashlands, back in 2 hours Sunward Briar Ashlands, back in 4 hours Cloudrest Whitefall Ashlands, back in 4 hours Redleaf Amber Ashlands, back in 5 hours Silver Crow Ashlands, back in 5 hours Foxglove Silver Ashlands, back in 5 hours Whitefall Alder Ashlands, back in 5 hours`,now,now);
assert.equal(clarified.rows.length,13);assert.equal(clarified.warnings.length,0);
const raven=clarified.rows.find(row=>row.areaName==='Raven Crow Ashlands');
assert.equal(displayTimer(raven,now),'00:25:00');assert.equal(timerColor(raven,now),'#ff5050');
assert.equal(displayTimer(raven,now+25*60000),'02:00:00');assert.equal(timerColor(raven,now+25*60000),'#ffd34d');
assert.equal(displayTimer(raven,now+85*60000),'01:00:00');
assert.equal(displayTimer(raven,now+145*60000),'08:00:00');assert.equal(timerColor(raven,now+145*60000),'#55e879');
assert.equal(displayTimer(clarified.rows.find(row=>row.areaName==='Hearth Amber Ashlands'),now),'02:00:00');
assert.equal(displayTimer(clarified.rows[0],now),'09:00:00');
assert.equal(parse('Sunward Briar Ashlands, killed 15 hours ago',now-hour,now).rows[0].estimatedKilledAt,new Date(now-16*hour).toISOString());
assert.throws(()=>parse('Sunward Briar Ashlands, back in 10 hours',now,now));
assert.throws(()=>parse('Sunward Briar Ashlands, killed 2 hours ago Sunward Briar Ashlands, killed 1 hour ago',now,now));
assert.throws(()=>parse(message,now+hour,now));
const original={eventId:'real',boss:'Cinder Colossus',area:'zone',areaName:'Sunward Briar Ashlands',receivedAt:new Date(now-hour).toISOString(),source:'apex_defeat announcement'};
const merged=mergeImports([original,...result.rows],result.rows);assert.equal(merged.length,15);assert.equal(merged[0].eventId,'real');
const zones=deathZones(merged,[{id:'zone',name:'Sunward Briar Ashlands'}]);assert.equal(zones.zones.get('zone').latest.eventId,'real');
console.log('Discord import checks passed: all 14 sample zones, remaining-time arithmetic, reference time, color boundaries, duplicates, replacement and newer confirmed kills.');
(async()=>{
  let reads=0,saves=0,copied='',previewed=0;
  const loaded=await pasteAndLoad({readText:async()=>{reads++;return message;},reference:now,now,
    onText:text=>copied=text,onParsed:parsed=>previewed=parsed.rows.length,save:async rows=>{saves++;return rows.length;}});
  assert.equal(reads,1);assert.equal(saves,1);assert.equal(copied,message);assert.equal(previewed,14);assert.equal(loaded.count,14);
  await assert.rejects(pasteAndLoad({readText:async()=>'',save:async()=>{throw Error('Must not save');}}),/Clipboard is empty/);
  await assert.rejects(pasteAndLoad({readText:async()=>{throw Object.assign(new Error('blocked'),{name:'NotAllowedError'});},save:async()=>{throw Error('Must not save');}}),{name:'NotAllowedError'});
  const partial=await pasteAndLoad({readText:async()=>'Sunward Briar Ashlands, killed 2 hours ago Other Ashlands, unknown wording',reference:now,now,save:async()=>assert.fail('Warnings require review')});
  assert.equal(partial.needsReview,true);
  console.log('Paste-and-load checks passed: one clipboard read, save all 14 timers, empty/blocked clipboard handling, warning review.');
})().catch(error=>{console.error(error);process.exitCode=1;});
