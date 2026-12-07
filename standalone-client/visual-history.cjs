'use strict';
function createVisualHistory(){
  const samples=[];
  return {samples,append(packet){
    if(!packet||!Array.isArray(packet.samples))return [];
    for(const sample of packet.samples.slice(-400)){
      // Restrict the envelope, and bound the renderer-provided metadata.
      if(!sample||typeof sample.time!=='string'||!Number.isFinite(Date.parse(sample.time)))continue;
      const text=JSON.stringify(sample);if(text.length>10000)continue;
      samples.push(JSON.parse(text));
    }
    if(samples.length>900)samples.splice(0,samples.length-900);
    return Array.isArray(packet.marks)?packet.marks.filter(mark=>['loading-settled','clean-look-marked'].includes(mark)).slice(-4):[];
  }};
}
module.exports={createVisualHistory};
