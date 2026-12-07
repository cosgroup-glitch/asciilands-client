'use strict';
const path=require('node:path');
(async()=>{
  const {packager}=await import('@electron/packager');
  const root=path.resolve(__dirname,'..');
  const version=require('../package.json').version;
  const result=await packager({dir:root,name:'AsciilandsDesktop',platform:'win32',arch:'x64',out:path.join(root,'dist',version),overwrite:true,
    asar:true,prune:true,extraResource:[path.resolve(root,'..','hud-mover')],
    ignore:[/^\/dist(?:\/|$)/,/^\/data(?:\/|$)/,/^\/test-output(?:\/|$)/,/^\/test(?:\/|$)/,/^\/scripts(?:\/|$)/],
    win32metadata:{CompanyName:'Local personal client',FileDescription:'Asciilands Desktop (unofficial)',ProductName:'Asciilands Desktop'}});
  console.log(result.join('\n'));
})().catch(error=>{console.error(error);process.exitCode=1;});
