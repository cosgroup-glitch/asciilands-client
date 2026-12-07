'use strict';
const {app,session}=require('electron'),fs=require('node:fs'),path=require('node:path');
const {runNetworkCheck}=require('../network-check.cjs');
const output=path.resolve(__dirname,'../test-output/network-comparison');fs.mkdirSync(output,{recursive:true});
app.setPath('userData',path.join(output,'profile'));
app.whenReady().then(async()=>{
  try{
    const isolated=session.fromPartition('network-comparison');const results=[];
    for(const realm of ['na','eu','ap']){
      const result=await runNetworkCheck({realm,chromiumFetch:isolated.fetch.bind(isolated)});results.push(result);
      console.log(JSON.stringify(result));
    }
    fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
    app.exit(0);
  }catch(error){console.error(error.name);app.exit(1);}
});
