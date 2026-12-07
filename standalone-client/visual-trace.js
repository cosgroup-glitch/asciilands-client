/* Read-only visual state sampling. Never changes native renderer flags. */
(() => {
  'use strict';
  if(window.AsciilandsVisualTrace)return;
  const rows=[],marks=[];
  let previous='',previousLoading=null,until=performance.now()+20000,next=0,settleAt=0;
  const bool=value=>typeof value==='boolean'?value:null;
  function capture(reason='sample'){
    try{
      const now=performance.now(),ws=window.ak_wsState||{},body=document.body;
      const loading=window.ak_entry_ready===false||!!window.akZoneTransferActive||!!ws.pendingMapReload||!!ws.mapLoadRequestedRel||!!body?.classList.contains('world-arriving')||!!body?.classList.contains('entry-loading');
      if(loading!==previousLoading){
        if(previousLoading!==null){reason=loading?'loading-start':'loading-end';if(!loading)settleAt=now+15000;}
        previousLoading=loading;until=now+20000;
      }
      if(settleAt&&now>=settleAt){settleAt=0;reason='loading-settled';marks.push(reason);}
      const canvas=document.getElementById('browserlands_canvas'),css=canvas?getComputedStyle(canvas):null,rect=canvas?.getBoundingClientRect();
      const effects=document.getElementById('scene-glyph-surface'),gpu=window.akGpuRenderer,glyphs=window.akGpuGlyphs;
      const stats=glyphs?.stats?.()||{};
      let nativeZoom=null;try{const value=window.GetGameplayCameraZoom?.();if(Number.isFinite(value))nativeZoom=value;}catch{}
      const finite=value=>Number.isFinite(value)?value:null;
      const controls={};
      for(const id of ['graphics-quality','graphics-detail','render-resolution','effects-strength','effects-reduced-motion','effects-smooth-terrain','effects-moving-sun','effects-fixed-daylight','camera-distance','camera-tilt-setting','settings-gpu-renderer','settings-gpu-light']){
        const el=document.getElementById(id);if(el)controls[id]=el.type==='checkbox'?!!el.checked:String(el.value).slice(0,40);
      }
      const row={time:new Date().toISOString(),ms:Math.round(now),reason,loading,entryReady:bool(window.ak_entry_ready),connected:!!ws.connected,zoneTransfer:!!window.akZoneTransferActive,
        canvas:canvas?{width:canvas.width,height:canvas.height,displayWidth:Math.round(rect.width),displayHeight:Math.round(rect.height),filter:css.filter,imageRendering:css.imageRendering,opacity:css.opacity}:null,
        devicePixelRatio:window.devicePixelRatio,effectsSurface:effects?{width:effects.width,height:effects.height}:null,
        renderDetail:{density:Number.isFinite(window.akGraphicsDetail)?window.akGraphicsDetail:null,factor:Number.isFinite(window.akDetailFactor)?window.akDetailFactor:null,magnification:Number.isFinite(window.akViewMagnification)?window.akViewMagnification:null,viewZoom:Number.isFinite(window.akViewZoomLevel)?window.akViewZoomLevel:null},
        grid:{columns:finite(window.ak_width),rows:finite(window.ak_height),maxColumns:finite(window.ak_max_width),maxRows:finite(window.ak_max_height),cellWidth:finite(window.ak_cell_width),cellHeight:finite(window.ak_cell_height),ratio:finite(window.ak_ratio),font:finite(window.ak_font),nativeZoom},
        gpu:{active:bool(gpu?.active),enabled:bool(gpu?.enabled),glyphs:bool(gpu?.glyphs),terrain:bool(gpu?.terrain),terrainActive:bool(gpu?.terrainActive),glyphPass:bool(glyphs?.active)},
        glyphFrames:Number.isFinite(stats.frames)?stats.frames:null,cpuFrames:Number.isFinite(stats.cpuFrames)?stats.cpuFrames:null,controls};
      const signature=JSON.stringify([row.loading,row.entryReady,row.connected,row.canvas,row.effectsSurface,row.gpu,row.controls,row.renderDetail,row.grid]);
      if(signature!==previous){if(reason==='sample')row.reason='visual-state-change';until=now+20000;previous=signature;}
      rows.push(row);if(rows.length>400)rows.shift();return row;
    }catch{return null;}
  }
  window.AsciilandsVisualTrace={
    read(){return {samples:rows.splice(0),marks:marks.splice(0)};},
    mark(){until=performance.now()+20000;capture('clean-look-marked');marks.push('clean-look-marked');return true;}
  };
  setInterval(()=>{const now=performance.now();if(now<next)return;capture();next=now+(now<until?100:1000);},100);
  capture('installed');
})();
