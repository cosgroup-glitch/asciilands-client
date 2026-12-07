'use strict';
const fs=require('node:fs'),path=require('node:path');
function saveInventory(directory,inventory){
  if(!inventory||!/^[-\w.]{1,80}$/.test(inventory.build)||!Array.isArray(inventory.controls)||inventory.controls.length>1500)return;
  const text=JSON.stringify(inventory,null,2);if(text.length>500000)return;
  fs.mkdirSync(directory,{recursive:true});
  const latest=path.join(directory,'latest.json');let previous=null;try{previous=JSON.parse(fs.readFileSync(latest,'utf8'));}catch{}
  if(previous&&JSON.stringify(previous)===JSON.stringify(inventory))return;
  const old=new Map((previous?.controls||[]).map(row=>[row.id,JSON.stringify(row)]));
  const current=new Map(inventory.controls.map(row=>[row.id,JSON.stringify(row)]));
  const delta={capturedAt:new Date().toISOString(),from:previous?.build||null,to:inventory.build,
    added:[...current.keys()].filter(id=>!old.has(id)),removed:[...old.keys()].filter(id=>!current.has(id)),changed:[...current.keys()].filter(id=>old.has(id)&&old.get(id)!==current.get(id))};
  fs.writeFileSync(path.join(directory,inventory.build+'.json'),text);
  fs.appendFileSync(path.join(directory,'changes.jsonl'),JSON.stringify(delta)+'\n');fs.writeFileSync(latest,text);
}
module.exports={saveInventory};
