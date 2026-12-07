'use strict';
const fs=require('node:fs'),path=require('node:path');
function createDiagnosticStore({directory,report,limit=80,now=()=>new Date()}){
  fs.mkdirSync(directory,{recursive:true});
  // Preserve the previous run's last checkpoint before startup replaces it.
  const checkpointPath=path.join(directory,'checkpoint.json');
  if(fs.existsSync(checkpointPath))fs.copyFileSync(checkpointPath,path.join(directory,'previous-checkpoint.json'));
  let sequence=0;
  function write(file,value){
    const temporary=file+'.tmp';fs.writeFileSync(temporary,JSON.stringify(value,null,2));fs.renameSync(temporary,file);
  }
  function save(reason,{checkpoint=false}={}){
    const captured=now().toISOString();
    const value={...JSON.parse(report()),automatic:{reason,captured,stateSource:'last successful renderer sample; see captured/sample times'}};
    if(checkpoint){write(path.join(directory,'checkpoint.json'),value);return;}
    const name=captured.replace(/[:.]/g,'-')+'-'+String(++sequence).padStart(4,'0')+'-'+reason.replace(/[^a-z0-9-]/gi,'').slice(0,60)+'.json';
    write(path.join(directory,name),value);
    const files=fs.readdirSync(directory).filter(name=>/^\d{4}-.*\.json$/.test(name)).sort();
    for(const file of files.slice(0,Math.max(0,files.length-limit)))fs.unlinkSync(path.join(directory,file));
    return name;
  }
  return {save};
}
module.exports={createDiagnosticStore};
