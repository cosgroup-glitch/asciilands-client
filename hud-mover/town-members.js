(() => {
  'use strict';
  // Read the town supplied to the native renderer; never request extra membership data.
  let town=null, expanded=true, host=null, panel=null, signature='', wrapped=null;
  const style=document.createElement('style');
  style.textContent='#town-people.al-members-expanded>.town-person,#town-people.al-members-expanded>.town-people-head{display:none!important}.al-members-list{max-height:50vh;overflow-y:auto;scrollbar-gutter:stable}.al-members-toolbar{display:flex;align-items:center;gap:12px;margin:8px 0}.al-members-toolbar h4{margin:0}.al-members-toolbar button{margin-left:auto}.al-members-list .town-person{min-height:38px}.al-members-list .town-person-who{flex-wrap:wrap}';
  document.head.append(style);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function rowsFor(t){
    const state=window.ak_wsState||{},actor=state.memberTag||'',ranks=t.ranks||[{id:'officer',name:'Officer'},{id:'resident',name:'Resident'}];
    const order=['owner',...ranks.map(r=>r.id),'invited'],members={...t.actor_roles,[t.owner_actor_key]:'owner'},peers=Object.values(state.peers||{}),rows=[];
    for(const key of new Set([...Object.keys(members),...Object.keys(t.invitations||{})])){
      const invitation=t.invitations?.[key],member=members[key],kind=invitation&&(!member||member==='visitor')?'invited':member;
      if(!order.includes(kind))continue;
      const slot=t.member_slots?.[key],peer=slot===undefined?null:peers.find(p=>p.slot===slot);
      const name=key===actor?state.playerName:peer?.name||t.member_names?.[key]||invitation?.name||(kind==='owner'?t.owner_name:'')||'Returning member';
      const last=t.member_last_online?.[key],minutes=Math.max(0,Math.floor((Date.now()-Number(last))/60000));
      const where=key===actor?'You':kind==='invited'?'':slot!==undefined?'In region':!Number.isFinite(last)||last<=0?'Away':'Online '+(minutes<1?'just now':minutes<60?minutes+'m ago':minutes<1440?Math.floor(minutes/60)+'h ago':Math.floor(minutes/1440)+'d ago');
      rows.push({key,name,kind,where,rank:ranks.find(r=>r.id===kind)?.name||({owner:'Leader',invited:'Invited'}[kind]||kind)});
    }
    return rows.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind)||a.name.localeCompare(b.name));
  }
  function manage(index){
    const target=Math.floor(index/4);
    // Native pager handlers only redraw locally. Keep native permission checks and confirmations.
    for(let n=0;n<250;n++){
      const pager=host.querySelector('.town-people-head b'),page=Number(pager?.textContent.split('/')[0])-1;
      if(!Number.isFinite(page)||page===target)break;
      const button=host.querySelector('[aria-label="'+(page<target?'Next page':'Previous page')+'"]');
      if(!button||button.disabled)break;
      const before=host.dataset.key;button.click();if(host.dataset.key===before)break;
    }
    expanded=false;signature='';render();host.scrollIntoView({block:'nearest'});
  }
  function render(){
    const next=document.getElementById('town-people');
    const stale=document.documentElement.getAttribute('data-al-extension-stale')==='true';
    if(!next||!town?.actor_roles||stale){host?.classList.remove('al-members-expanded');panel?.remove();panel=null;signature='';return;}
    if(host!==next||!panel?.isConnected){host?.classList.remove('al-members-expanded');panel?.remove();host=next;panel=el('section',undefined,'town-section al-members');host.before(panel);signature='';}
    const rows=rowsFor(town),sig=JSON.stringify([town.claim_id,rows,expanded]);
    host.classList.toggle('al-members-expanded',expanded);
    if(sig===signature)return;signature=sig;
    const toolbar=el('div',undefined,'al-members-toolbar'),title=el('h4',expanded?'Members ('+rows.length+')':'Member view');
    const toggle=el('button',expanded?'Use pages':'Show all members');toggle.type='button';toggle.onclick=()=>{expanded=!expanded;signature='';render();};toolbar.append(title,toggle);panel.replaceChildren(toolbar);
    if(!expanded)return;
    const list=el('div',undefined,'al-members-list');list.setAttribute('aria-label','All town members');
    rows.forEach((r,index)=>{const line=el('div',undefined,'town-person'),who=el('div',undefined,'town-person-who'),actions=el('div',undefined,'town-person-actions');who.append(el('b',r.name),el('span',r.rank,'town-role '+r.kind));if(r.where)who.append(el('small',r.where));if(town.successor_actor===r.key)who.append(el('small','Offered leadership'));
      const button=el('button','Manage');button.type='button';button.onclick=()=>manage(index);actions.append(button);line.append(who,actions);list.append(line);});panel.append(list);
  }
  function tick(){
    const api=window.BrowserlandsTowns;
    if(api&&typeof api.refresh==='function'&&api.refresh!==wrapped){
      const original=api.refresh;
      wrapped=function(t,...args){const result=Reflect.apply(original,this,[t,...args]);town=t;render();return result;};api.refresh=wrapped;
    }
    render();
  }
  tick();setInterval(tick,750);
})();
