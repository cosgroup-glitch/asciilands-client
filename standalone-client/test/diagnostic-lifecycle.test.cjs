'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {EventEmitter}=require('node:events'),{createRequire}=require('node:module');
test('main process saves immediate incidents once and saves on normal close even when renderer hangs',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'asciilands-lifecycle-')),data=path.join(root,'AsciilandsDesktop');fs.mkdirSync(data);
  fs.writeFileSync(path.join(data,'client-settings.json'),JSON.stringify({enableMods:false}));
  let win,hang=false,quit=false;const intervals=[],handlers={};
  const app=new EventEmitter();Object.assign(app,{commandLine:{appendSwitch(){}},getPath:()=>root,setPath(){},setName(){},getVersion:()=> 'test',requestSingleInstanceLock:()=>true,whenReady:()=>Promise.resolve(),quit(){const event={preventDefault(){this.prevented=true;}};app.emit('before-quit',event);if(!event.prevented)quit=true;}});
  class Window extends EventEmitter{
    constructor(){super();win=this;this.webContents=new EventEmitter();Object.assign(this.webContents,{getURL:()=> 'https://asciilands.io/play/',setWindowOpenHandler(){},executeJavaScript:()=>hang?new Promise(()=>{}):Promise.resolve({state:{connected:true,sampledAt:new Date().toISOString()},events:[]})});}
    isDestroyed(){return false;}isMinimized(){return false;}isMaximized(){return false;}isFullScreen(){return false;}getNormalBounds(){return {x:0,y:0,width:1440,height:960};}show(){}async loadURL(){}setTitle(){}
  }
  const electron={screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:1920,height:1080}}]},ipcMain:{handle(name,fn){handlers[name]=fn;}},app,BrowserWindow:Window,Menu:{buildFromTemplate:x=>x,setApplicationMenu(){}},session:{fromPartition:()=>({setUserAgent(){},setPermissionRequestHandler(){},setPermissionCheckHandler(){},webRequest:{onErrorOccurred(){}}})},shell:{},clipboard:{},dialog:{}};
  const main=path.resolve(__dirname,'../main.cjs'),localRequire=createRequire(main);
  vm.runInNewContext(fs.readFileSync(main,'utf8'),{require:name=>name==='electron'?electron:localRequire(name),__dirname:path.dirname(main),process:{argv:[],versions:{chrome:'156',electron:'45'},platform:'win32'},console,
    setInterval:fn=>intervals.push(fn),clearTimeout,setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,20))});
  await new Promise(resolve=>setTimeout(resolve,20));assert.ok(win);
  const frame={};win.webContents.mainFrame=frame;
  const event={sender:win.webContents,senderFrame:frame};
  assert.equal(handlers['client-settings-save'](event,{softwareRendering:true,enableMods:false,unexpected:true}).softwareRendering,true);
  assert.equal(handlers['client-settings-read'](event).enableMods,false);
  assert.throws(()=>handlers['client-settings-save']({sender:win.webContents,senderFrame:{}},{enableMods:true}));
  assert.throws(()=>handlers['client-settings-read']({sender:{getURL:()=> 'https://evil.test/'},senderFrame:frame}));
  const entry={time:new Date().toISOString(),type:'socket-closed',code:1006,reason:'SECRET',gameDebug:{capturedAt:new Date().toISOString(),status:'available',text:'Build: native-test\nConnection: offline\nCharacter: SECRET'}};
  const message='__ASCIILANDS_RUNTIME_DIAGNOSTIC__'+JSON.stringify(entry);
  win.webContents.emit('console-message',{message});win.webContents.emit('console-message',{message});
  const directory=path.join(data,'logs/automatic');let files=fs.readdirSync(directory).filter(f=>f.includes('socket-closed'));assert.equal(files.length,1);
  const report=fs.readFileSync(path.join(directory,files[0]),'utf8');assert.equal(report.includes('SECRET'),false);
  assert.match(JSON.parse(report).gameDebug.lastFailure.text,/Build: native-test/);
  hang=true;win.emit('close',{preventDefault(){}});await new Promise(resolve=>setTimeout(resolve,60));assert.equal(quit,true);
  files=fs.readdirSync(directory);assert.equal(files.some(f=>f.includes('client-closed')),true);assert.equal(JSON.parse(fs.readFileSync(path.join(directory,'checkpoint.json'))).automatic.reason,'shutdown-checkpoint');
});
