import OBR from '@owlbear-rodeo/sdk';
import {makeBridge,storageKey} from './bridge.js';
if(OBR.isAvailable)OBR.onReady(async()=>{
  const playerId=OBR.player.id;
  makeBridge({obr:OBR,playerId,playerName:await OBR.player.getName(),historyKey:storageKey(OBR.room.id,playerId,'history'),
    notify:(message,variant)=>OBR.notification.show(message,variant)});
});
