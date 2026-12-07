(() => {
  'use strict';
  const HOUR=3600000;
  function duration(text){
    const words={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
    const pattern=/(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(days?|hours?|hrs?|minutes?|mins?|seconds?|secs?)/gi;
    let total=0,found=false;
    const remaining=String(text).replace(pattern,(_all,n,unit)=>{
      found=true;const value=Object.hasOwn(words,n.toLowerCase())?words[n.toLowerCase()]:Number(n);
      total+=value*(/^day/i.test(unit)?24*HOUR:/^(hour|hr)/i.test(unit)?HOUR:/^(minute|min)/i.test(unit)?60000:1000);return '';
    }).replace(/\band\b|[,\s]/gi,'');
    if(!found||remaining||!Number.isFinite(total))throw new Error('Unrecognized duration: '+text);
    return total;
  }
  function parse(text,reference=Date.now(),now=Date.now()){
    const anchor=typeof reference==='number'?reference:Date.parse(reference);
    if(!Number.isFinite(anchor)||anchor>now+300000)throw new Error('Choose a valid message time that is not in the future.');
    const clean=String(text).replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\*\*/g,'').replace(/&#x20;|&#32;|&nbsp;/gi,' ').replace(/\r/g,'');
    const amount='(?:\\d+(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
    const unit='(?:days?|hours?|hrs?|minutes?|mins?|seconds?|secs?)';
    const period=`${amount}\\s*${unit}(?:\\s*(?:,|and)?\\s*${amount}\\s*${unit})*`;
    const pattern=new RegExp(`([\\p{L}\\p{N}][\\p{L}\\p{N}'’\\- \\t]*?\\bAshlands)\\s*,\\s*(killed\\s+${period}\\s+ago|(?:certain|back)\\s+in\\s+${period})`,'giu');
    const rows=[],warnings=[],names=new Set();
    for(const match of clean.matchAll(pattern)){
      const name=match[1].trim(),phrase=match[2].trim(),lower=phrase.toLowerCase(),key=name.toLowerCase();
      if(names.has(key))throw new Error('Duplicate zone in message: '+name);names.add(key);
      const raw=phrase.replace(/^(?:killed|certain in|back in)\s+/i,'').replace(/\s+ago$/i,'');
      const ms=duration(raw),elapsed=lower.startsWith('killed')?ms:(lower.startsWith('certain')?8*HOUR:6*HOUR)-ms;
      if(elapsed<0||elapsed>365*24*HOUR){warnings.push('Skipped inconsistent time for '+name);continue;}
      const killed=anchor-elapsed;
      rows.push({eventId:`discord:${key.slice(0,160)}:${Math.floor(killed/1000)}`,boss:'Cinder Colossus',bossId:null,area:null,areaName:name,
        receivedAt:new Date(now).toISOString(),diedAt:null,estimatedKilledAt:new Date(killed).toISOString(),referenceAt:new Date(anchor).toISOString(),
        source:'discord paste',sourceTiming:phrase.slice(0,160),position:null,locationSource:null,availableFields:[]});
    }
    const mentioned=[...clean.matchAll(/\bAshlands\s*,/gi)].length;
    if(mentioned>rows.length)warnings.push(`${mentioned-rows.length} zone line(s) could not be imported; check their wording.`);
    if(!rows.length)throw new Error('No supported Ashlands timers found. Paste the zone names and their killed/back/certain times.');
    return {rows,warnings,referenceAt:new Date(anchor).toISOString()};
  }
  function mergeImports(log,rows){
    const names=new Set(rows.map(row=>String(row.areaName).trim().toLowerCase()));
    return [...log.filter(row=>row.source!=='discord paste'||!names.has(String(row.areaName).trim().toLowerCase())),...rows]
      .sort((a,b)=>Date.parse(a.receivedAt)-Date.parse(b.receivedAt)).slice(-500);
  }
  async function pasteAndLoad({readText,save,reference=Date.now(),now=Date.now(),onText=()=>{},onParsed=()=>{}}){
    const text=await readText();if(!String(text).trim())throw new Error('Clipboard is empty. Copy the Discord timer message first.');
    onText(text);const parsed=parse(text,reference,now);onParsed(parsed);
    if(parsed.warnings.length)return {...parsed,needsReview:true};
    const count=await save(parsed.rows);return {...parsed,count,needsReview:false};
  }
  const api={parse,duration,mergeImports,pasteAndLoad};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.AsciilandsBossImport=api;
})();
