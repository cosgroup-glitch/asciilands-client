'use strict';
function sanitizeTransport(value){
  if(!value||typeof value!=='object')return null;
  const out={};
  out.realm=['eu','na','ap'].includes(value.realm)?value.realm:'unknown';
  out.assetVersion=typeof value.assetVersion==='string'&&/^[a-f0-9]{6,64}$/i.test(value.assetVersion)?value.assetVersion:'unknown';
  try{const url=new URL(value.gateway);out.gateway=['wss:','https:'].includes(url.protocol)&&['api.asciilands.io','api-na.asciilands.io','api-ap.asciilands.io','asciilands.io'].includes(url.hostname)&&!url.username&&!url.password?url.origin:'unknown';}catch{out.gateway='unknown';}
  for(const key of ['socketState','socketAgeMs','receiveQuietMs','reconnectBudget','framesStarted','framesCompleted','lastFrameAgeMs','lastPoseSentAgeMs','lastCloseCode','lastCloseQuietMs','lastCloseConnectedMs'])out[key]=Number.isFinite(value[key])?value[key]:null;
  for(const key of ['autoReconnect','gatewayProbePending','gatewayHealthOk','closedForUpdate'])out[key]=typeof value[key]==='boolean'?value[key]:null;
  out.messageAgeMs={};
  for(const key of ['heartbeat_ack','lag','pose','pose_batch','pose_correction','state_delta','action_ack'])out.messageAgeMs[key]=Number.isFinite(value.messageAgeMs?.[key])?value.messageAgeMs[key]:null;
  out.addonWork={};
  for(const key of ['hud_scanCount','hud_scanLastMs','hud_scanMaxMs','hud_fitLastMs','hud_fitMaxMs','radar_lastTickMs','radar_maxTickMs'])if(Number.isFinite(value.addonWork?.[key])&&value.addonWork[key]>=0)out.addonWork[key]=value.addonWork[key];
  return out;
}
module.exports={sanitizeTransport};
