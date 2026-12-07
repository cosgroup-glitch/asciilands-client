'use strict';
function restoreWindowState(raw,areas){
  const b=raw?.bounds;
  const valid=b&&['x','y','width','height'].every(key=>Number.isFinite(b[key]))&&b.width>=900&&b.height>=600;
  if(!valid)return {bounds:{width:1440,height:960},maximized:false,fullscreen:false};
  const area=areas.find(a=>b.x>=a.x&&b.y>=a.y&&b.x+100<=a.x+a.width&&b.y+40<=a.y+a.height)||areas[0];
  if(!area)return {bounds:{width:1440,height:960},maximized:false,fullscreen:false};
  const width=Math.max(900,Math.min(b.width,area.width)),height=Math.max(600,Math.min(b.height,area.height));
  return {bounds:{x:Math.max(area.x,Math.min(b.x,area.x+area.width-width)),y:Math.max(area.y,Math.min(b.y,area.y+area.height-height)),width,height},maximized:raw.maximized===true,fullscreen:raw.fullscreen===true};
}
function captureWindowState(win){return {bounds:win.getNormalBounds(),maximized:win.isMaximized(),fullscreen:win.isFullScreen()};}
module.exports={restoreWindowState,captureWindowState};
