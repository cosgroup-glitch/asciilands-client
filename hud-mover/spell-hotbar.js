(() => {
  'use strict';
  // F10 belongs to the native hide-interface control (game 0.4.7+).
  const keys=Array.from({length:9},(_,i)=>'F'+(i+1)),storageKey='asciilands.spellBindings.v1';
  function normalize(value){
    const out={},used=new Set();
    for(const key of keys){const spell=value?.[key];if(typeof spell==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(spell)&&!used.has(spell)){out[key]=spell;used.add(spell);}}
    return out;
  }
  // Equip, confirm selection, then invoke the game's normal cast exactly once.
  function createSelector({state,equip,select,cast,restore,notify,now}){
    let pending=null;
    function cancel(){pending?.ticket?.cancel?.();pending=null;}
    function tick(){
      if(!pending)return;
      const s=state();
      if(!s.ready||s.blocked){cancel();return;}
      if(now()-pending.start>(pending.ticket?12000:5000)){cancel();notify('Spell shortcut timed out. Try again.');return;}
      if(!s.known.includes(pending.spell)){cancel();return;}
      if(pending.ticket){
        if(s.equipped!=='glyph_wand'||s.selected!==pending.spell||s.zone!==pending.zone){cancel();return;}
        const ticket=pending.ticket;
        if(ticket.status==='failed'||(ticket.status==='accepted'&&now()>=ticket.readyAt&&!s.casting)){
          const previous=pending.previous;cancel();
          if(previous!=='glyph_wand'&&!restore(previous))notify('Previous weapon is no longer on the hotbar.');
        }
        return;
      }
      if(s.equipped!=='glyph_wand')return;
      if(s.selected===pending.spell){pending.ticket=cast(pending.spell);if(!pending.ticket){cancel();notify('Magic is not ready yet.');}return;}
      if(!pending.sent){pending.sent=true;if(!select(pending.spell)){cancel();notify('Could not select the spell.');}}
    }
    function request(spell){
      const s=state();if(!s.ready||s.blocked||!s.known.includes(spell))return false;
      if(pending){notify('A spell selection is still pending.');return false;}
      pending={spell,start:now(),sent:false,previous:s.equipped,zone:s.zone};
      if(s.equipped!=='glyph_wand'&&!equip()){cancel();notify('Put your wand on the normal hotbar first.');return false;}
      tick();return true;
    }
    return {request,tick,cancel};
  }
  if(typeof module==='object'&&module.exports){module.exports={normalize,createSelector};return;}
  let bindings={};try{bindings=normalize(JSON.parse(localStorage.getItem(storageKey)||'{}'));}catch{}
  const labels=new Map();let bar,status,signature='',lastPaint=0;
  function state(){
    const ws=window.ak_wsState,auth=ws?.authoritativeState||{},combat=window.BrowserlandsCombat?.state?.();
    const own=combat?.zone_id===ws?.currentZoneId?combat?.players?.find(row=>row.pid===ws?.publicId):null;
    const magic=auth.frontier?.magic||{},live=own?.magic||{};
    return {ready:!!ws?.connected&&!ws.travelBusy&&!window.akZoneTransferActive&&!window.akCombatDown&&!!window.Web_IsInGameReady?.()&&document.documentElement?.getAttribute('data-al-extension-stale')!=='true',
      blocked:!!document.hidden||!!document.body?.classList.contains('game-menu-open')||!!window.akBuildPlacementActive||document.documentElement?.getAttribute('data-al-ui-editing')==='true'||editing({target:document.activeElement}),
      zone:ws?.currentZoneId,casting:!!own?.magic_cast,
      known:Array.isArray(magic.known??live.known)?(magic.known??live.known):[],selected:magic.selected??live.selected,
      equipped:window.Browserlands?.state?.snapshot(['equipment'])?.equipment?.equippedTool??auth.equippedTool??''};
  }
  const notify=message=>{if(status)status.textContent=message;window.showActionToast?.('Spell hotbar',message,'',false);};
  function clickTool(tool){const slot=[...document.querySelectorAll('#inventory-hotbar .hotbar-slot[data-item-id]')].find(slot=>slot.dataset.itemId===tool);if(!slot||slot.disabled)return false;slot.click();return true;}
  function beginCast(spell){
    const game=window.Browserlands;if(typeof game?.magic?.cast!=='function'||typeof game.state?.subscribe!=='function')return null;
    const windup=Number(window.BrowserlandsCombat?.state?.()?.magic_catalog?.[spell]?.windup_ms);
    const ticket={status:'waiting',readyAt:Infinity};let stop=()=>{},timer;
    function cleanup(){clearTimeout(timer);stop();}
    ticket.cancel=cleanup;
    stop=game.state.subscribe('change',event=>{
      const ack=event?.action;if(ack?.kind!=='magic_cast')return;
      ticket.status=ack.ok?'accepted':'failed';
      // Start the full windup after the acknowledgement, then also wait for
      // the actor's live magic_cast to clear before restoring equipment.
      ticket.readyAt=performance.now()+(Number.isFinite(windup)?Math.max(0,windup):2000)+150;
      cleanup();
    });
    timer=setTimeout(()=>{ticket.status='failed';cleanup();},2200);
    game.magic.cast();return ticket;
  }
  const selector=createSelector({state,now:()=>performance.now(),notify,
    equip:()=>clickTool('glyph_wand'),restore:clickTool,
    select:spell=>!!window.Browserlands?.protocol?.sendAction('magic_select',{spell}),
    cast:beginCast});
  function editing(event){return !!event.target?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]');}
  function playing(event){return state().ready&&!state().blocked&&!editing(event)&&!document.body?.classList.contains('game-menu-open')&&!window.akBuildPlacementActive&&!document.hidden;}
  const held=new Set();
  // Installed at document_start, before the engine's camera key handlers.
  window.addEventListener('keydown',event=>{
    if(!bindings[event.code]||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||!playing(event))return;
    event.preventDefault();event.stopImmediatePropagation();held.add(event.code);
    if(!event.repeat)selector.request(bindings[event.code]);
  },true);
  window.addEventListener('keyup',event=>{if(held.delete(event.code)){event.preventDefault();event.stopImmediatePropagation();}},true);
  window.addEventListener('blur',()=>{held.clear();selector.cancel();});
  function assign(spell,key){
    const next={...bindings};for(const old of keys)if(next[old]===spell)delete next[old];
    if(key)next[key]=spell;bindings=normalize(next);signature='';
    try{localStorage.setItem(storageKey,JSON.stringify(bindings));if(status)status.textContent=key?`${key}: ${labels.get(spell)||spell}`:'Spell binding removed.';}catch{notify('Binding works this session, but could not be saved.');}
  }
  function mount(){
    if(bar||!document.body)return;
    const style=document.createElement('style');style.textContent=`
      #al-spell-hotbar{position:fixed;left:50%;transform:translateX(-50%);bottom:100px;z-index:1500;max-width:95vw;padding:6px 9px;background:rgba(10,17,23,.94);border:1px solid #7796b5;color:#e6f0ff;font:12px system-ui;pointer-events:auto}
      #al-spell-hotbar[hidden],body.camera-capture #al-spell-hotbar,body.camera-capture #al-camera-zoom{display:none!important}#al-spell-slots{display:flex;gap:5px;flex-wrap:wrap;justify-content:center}
      #al-spell-hotbar button{position:relative;padding:6px 9px;background:#172333;border:1px solid #6784a2;color:#e6f0ff;font:12px system-ui;cursor:pointer}
      #al-spell-hotbar button[aria-pressed="true"]{border-color:#ffda75;background:#3c3520}#al-spell-hotbar button:disabled{opacity:.5;cursor:default}
      #al-spell-hotbar kbd{margin-right:6px;color:#ffda75}#al-spell-status{font-size:11px;color:#b9c9da;margin-top:3px}
      .al-spell-binding{display:flex;align-items:center;gap:6px;font:12px system-ui;margin:5px 0}.al-spell-binding select{min-width:95px;color:#e6f0ff;background:#172333;border:1px solid #6784a2;padding:4px}
    `;document.head.append(style);
    bar=document.createElement('section');bar.id='al-spell-hotbar';bar.setAttribute('aria-label','Spell hotbar');
    const slots=document.createElement('div');slots.id='al-spell-slots';status=document.createElement('div');status.id='al-spell-status';status.setAttribute('role','status');
    bar.append(slots,status);document.body.append(bar);
  }
  function paint(){
    mount();if(!bar)return;const s=state();
    if(!s.ready)selector.cancel();else selector.tick();
    bar.hidden=!s.ready||document.body.classList.contains('game-menu-open')||!Object.keys(bindings).length;
    const normal=document.getElementById('inventory-hotbar');
    if(!bar.hidden&&normal){const rect=normal.getBoundingClientRect(),offsetY=parseFloat(normal.style.getPropertyValue('--al-y'))||0,scale=rect.height/(normal.offsetHeight||rect.height)||1;if(rect.height>0)bar.style.bottom=Math.max(8,innerHeight-(rect.top-offsetY*scale)+8)+'px';}
    for(const row of document.querySelectorAll('#magic-spells .magic-spell[data-spell]')){
      const spell=row.dataset.spell;if(!s.known.includes(spell))continue;
      const title=row.querySelector('h4')?.textContent||spell;labels.set(spell,title);
      let control=row.querySelector('.al-spell-binding select');
      if(!control){
        const label=document.createElement('label');label.className='al-spell-binding';label.append(document.createTextNode('Shortcut '));control=document.createElement('select');control.setAttribute('aria-label','Shortcut for '+title);
        for(const key of ['',...keys]){const option=document.createElement('option');option.value=key;option.textContent=key||'Unbound';control.append(option);}
        control.addEventListener('change',event=>{event.stopPropagation();assign(spell,control.value);});
        for(const type of ['keydown','keyup','pointerdown','pointerup','click'])control.addEventListener(type,event=>event.stopPropagation());
        label.append(control);row.append(label);
      }
      const value=keys.find(key=>bindings[key]===spell)||'';if(control.value!==value)control.value=value;
    }
    const next=JSON.stringify([bindings,s.known,s.selected,s.equipped,[...labels]]);if(next===signature)return;signature=next;
    const slots=bar.querySelector('#al-spell-slots');slots.replaceChildren();
    for(const key of keys){
      const spell=bindings[key];if(!spell)continue;
      const button=document.createElement('button');button.type='button';button.disabled=!s.known.includes(spell);button.setAttribute('aria-pressed',String(s.selected===spell&&s.equipped==='glyph_wand'));
      const keyLabel=document.createElement('kbd');keyLabel.textContent=key;button.append(keyLabel,document.createTextNode(labels.get(spell)||spell.replaceAll('_',' ')));
      button.title='Cast once, then return to your previous weapon';button.addEventListener('click',()=>{if(playing({target:button}))selector.request(spell);});slots.append(button);
    }
  }
  setInterval(()=>{if(performance.now()-lastPaint<100)return;lastPaint=performance.now();paint();},100);
})();
