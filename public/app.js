'use strict';
const $=id=>document.getElementById(id), panel=$('panel'), content=$('panel-content'), toolbar=$('toolbar');
const desktop=window.takeABreak, TOKEN='take-a-break.session.v1';
const BREEDS=window.DOG_BREEDS;
const ALL_DOGS='all';
const breedLabel=id=>BREEDS.find(b=>b[0]===id)?.[1]||'Teddy';
const ACC=[['none','None'],['bow','Bow'],['tie','Tie'],['bandana','Bandana'],['glasses','Glasses']];
const STATUS={available:'Available',focus:'Focus',meeting:'Meeting',break:'On a break'};
const ACTIONS={coffee:['☕','Coffee?','invited you for coffee'],lunch:['🍱','Lunch?','invited you to lunch'],highfive:['🙌','High five','sent you a high five'],pat:['🦴','Dog treat','sent your dog a treat'],stretch:['🌿','Stretch','invited you to stretch'],hello:['👋','Say hi','said hello'],message:['💬','Message','sent you a message']};
const e=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
let token=localStorage.getItem(TOKEN), state=null, tab='', mode='create', selected=null, draft='', busy=false, syncing=false, connected=false, poll, seen=null, readAt=0, tipTimer, playingUntil=0, pose='', motionStarted=0, dragging=false, dragDir=1, press=null, lastSize=0, browserPos={x:0,y:0}, signup={dogName:'',breed:'teddy',roomName:'',code:''}, custom=null, openSignature='', cloudConfig={}, creationKey='';
const now=()=>Date.now();
function showTip(text,ms=3500){$('speech').textContent=text;$('speech').hidden=false;clearTimeout(tipTimer);tipTimer=setTimeout(()=>$('speech').hidden=true,ms);}
function notice(text='',bad=false){const n=$('notice');n.textContent=text;n.hidden=!text;n.classList.toggle('error',bad);}
function play(type='pat'){pose=type;motionStarted=now();playingUntil=motionStarted+1600;animate();}
function button(text,cls,fn){const b=e('button',cls,text);b.type='button';b.onclick=fn;return b;}
function addField(form,label,opts={}){
 const l=e('label','',label);const n=e(opts.tag||'input');for(const [key,val] of Object.entries(opts)){if(key!=='tag'&&key!=='onInput')n[key]=val;}
 if(opts.onInput)n.oninput=()=>opts.onInput(n.value);
 l.append(n);form.append(l);return n;
}
function select(items,value){const n=e('select');for(const [key,label] of items){const o=e('option','',label);o.value=key;n.append(o);}n.value=value??items[0]?.[0]??'';return n;}
function avatar(m){const c=e('canvas');c.width=96;c.height=104;c.setAttribute('aria-hidden','true');drawDog(c,m.breed,m.accessory,m.status);const a=e('div','avatar');a.append(c);return a;}
function statusDot(m){return e('span','dot '+(m.online?m.status:'offline'));}
function updateConnection(value){connected=value;$('online-dot').classList.toggle('connected',value);$('online-dot').title=value?'Connected':'Disconnected';}
async function api(route,{method='GET',body,auth=true}={}){
 const headers={'Content-Type':'application/json'};if(auth&&token)headers.Authorization='Bearer '+token;
 const res=await fetch('/api/'+route,{method,headers,...(body?{body:JSON.stringify(body)}:{})});const data=await res.json();
 if(!res.ok){const err=new Error(data.error||'Could not connect.');err.status=res.status;throw err;}return data;
}
function me(){return custom&&tab==='settings'?{...state?.me,...custom}:state?.me||{breed:signup.breed,accessory:'none',status:'available',dogName:'Your dog'};}
function animate(){
 const m=me(), t=now(), reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const active=t<playingUntil, poses={pat:'pat',hello:'wave',highfive:'paws',coffee:'jump',lunch:'jump',stretch:'jump',message:'tilt'};
 const scene=dragging?'run':active?(poses[pose]||'pat'):['focus','meeting'].includes(m.status)?'sleep':'idle';
 const frame=reduced?0:Math.floor((active&&!dragging?t-motionStarted:t)/(dragging?95:125));
 $('dog').dataset.scene=scene;$('dog').dataset.frame=String(frame);$('dog').dataset.breed=m.breed;
 drawDog($('dog'),m.breed,m.accessory,m.status,{scene,frame,dir:dragDir});
}
setInterval(animate,95);animate();
window.addEventListener('dog-sprite-ready',()=>{animate();if(['setup','settings','team','manage'].includes(tab))renderPanel(true);});
// The hub only returns broadcasts addressed to this member at send time.
function incoming(ev){return state&&ev.from!==state.me.id&&(ev.to===state.me.id||ev.to===ALL_DOGS);}
function unread(){return state?.events.filter(ev=>incoming(ev)&&ev.at>readAt).length||0;}
function updateUnread(){const n=unread();$('inbox').hidden=!n;$('inbox').setAttribute('aria-label',n+' unread interaction'+(n===1?'':'s'));}
function markRead(){if(!state)return;readAt=Math.max(readAt,...state.events.filter(incoming).map(ev=>ev.at),0);localStorage.setItem('take-a-break.read.v1.'+state.me.id,String(readAt));updateUnread();}
function messageText(ev){const prefix=ev.to===ALL_DOGS?'All dogs · ':'';return prefix+(ev.type==='message'?ev.fromName+': '+ev.text:ACTIONS[ev.type][0]+' '+ev.fromName+' '+ACTIONS[ev.type][2]);}
function acceptState(next){
 const oldId=state?.me.id;state=next;updateConnection(true);
 if(oldId!==state.me.id){readAt=Number(localStorage.getItem('take-a-break.read.v1.'+state.me.id))||0;seen=null;}
 const newEvents=new Set(state.events.map(ev=>ev.id));
 if(seen){const newest=state.events.filter(ev=>incoming(ev)&&!seen.has(ev.id)).at(-1);
  if(newest&&['available','break'].includes(state.me.status)){if(tab==='history')markRead();else {showTip(messageText(newest),5500);play(newest.type);}}
 }
 seen=newEvents;updateUnread();
 if(selected&&selected!==ALL_DOGS&&!state.members.some(m=>m.id===selected&&m.id!==state.me.id))selected=null;
 if(selected===ALL_DOGS&&state.members.length<2)selected=null;
 if(!selected)selected=state.members.find(m=>m.id!==state.me.id)?.id||null;
 if(tab==='setup'){showPanel('');}
 const signature=state.members.map(m=>[m.id,m.dogName,m.breed,m.accessory,m.online,m.status].join(':')).join('|')+';'+state.room.name+';'+state.room.ownerId+';'+(tab==='history'?state.events.map(ev=>ev.id).join(','):'');
 if(signature!==openSignature&&['team','actions','message','history','manage'].includes(tab)&&!busy){const focus=document.activeElement;if(!(tab==='message'&&focus?.tagName==='TEXTAREA'))renderPanel(true);}
 openSignature=signature;
}
function clearSession(){
 localStorage.removeItem(TOKEN);token=null;state=null;seen=null;selected=null;custom=null;readAt=0;draft='';clearInterval(poll);updateConnection(false);updateUnread();showPanel('setup');
}
async function sync(){
 if(!token||syncing||busy)return;
 syncing=true;try{acceptState(await api('state'));}catch(err){if(err.status===401){clearSession();notice('Session ended. Join your room again.',true);}else updateConnection(false);}finally{syncing=false;}
}
function startPolling(){clearInterval(poll);const ms=Number(state?.pollIntervalMs||cloudConfig.pollIntervalMs)||(cloudConfig.ok?2500:15000);poll=setInterval(sync,Math.max(2500,ms)+(ms>2500?Math.floor(Math.random()*2000):0));}
function title(name,extras=[]){$('panel-title').textContent=name;$('panel-tools').replaceChildren(...extras);}
function renderPanel(keepNotice=false){
 if(!tab){panel.hidden=true;$('pet-ui').classList.remove('panel-open');for(const b of toolbar.querySelectorAll('button')){b.classList.remove('active');b.setAttribute('aria-pressed','false');}return;}
 panel.hidden=false;$('pet-ui').classList.add('panel-open');if(!keepNotice)notice();content.replaceChildren();
 for(const [id,key] of [['message-button','message'],['action-button','actions'],['team-button','team']]){$(id).classList.toggle('active',tab===key||(key==='message'&&tab==='history'));$(id).setAttribute('aria-pressed',String(tab===key||(key==='message'&&tab==='history')));}
 if(tab==='setup')return renderSetup();
 if(tab==='server')return renderServer();
 if(!state){showPanel('setup');return;}
 if(tab==='message'||tab==='actions')return renderInteraction();
 if(tab==='team')return renderTeam();
 if(tab==='settings')return renderSettings();
 if(tab==='history')return renderHistory();
 if(tab==='manage')return renderManage();
}
function showPanel(next){
 if(!state&&next&&next!=='server')next='setup';
 if(next==='settings')custom={dogName:state.me.dogName,breed:state.me.breed||'teddy',accessory:state.me.accessory};
 if(next!=='settings')custom=null;
 tab=next;renderPanel();animate();resize();
}
function toggle(next){showPanel(tab===next?'':next);}
function parseInvite(value){
 const text=value.trim().match(/(?:^|\s)Join:\s*(https?:\/\/\S+)/i)?.[1]||value.trim();
 if(/^[A-Fa-f0-9]{12}$/.test(text))return {code:text.toUpperCase(),origin:location.origin};
 let url;try{url=new URL(text);}catch{throw Error('Paste a valid invite link or 12-character code.');}
 const code=url.searchParams.get('code')?.toUpperCase();
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.hash||!code||!/^[A-F0-9]{12}$/.test(code)||[...url.searchParams.keys()].some(k=>k!=='code'))throw Error('Paste a valid invite link or 12-character code.');
 return {code,origin:url.origin};
}
function renderSetup(){
 title('Take a break',desktop?[button('Change hub','bare',()=>showPanel('server'))]:[]);
 content.append(e('p','intro','A little company for your workday.'));
 const seg=e('div','segmented');for(const [k,label] of [['create','Create room'],['join','Join room']])seg.append(button(label,mode===k?'active':'',()=>{mode=k;renderPanel();}));content.append(seg);
 const form=e('form');const row=e('div','field-row');
 addField(row,'Dog’s name',{id:'dog-name',value:signup.dogName,placeholder:'Biscuit',maxLength:24,required:true,onInput:v=>signup.dogName=v});
 const breedField=e('label','','Breed'), breedSelect=select(BREEDS.map(([id,label])=>[id,label]),signup.breed);breedSelect.id='signup-breed';breedSelect.onchange=()=>{signup.breed=breedSelect.value;animate();};breedField.append(breedSelect);row.append(breedField);form.append(row);
 if(mode==='create'){addField(form,'Room name',{id:'room-name',value:signup.roomName,placeholder:'Design studio',maxLength:40,required:true,onInput:v=>signup.roomName=v});if(cloudConfig.createKeyRequired)addField(form,'Hub creation key',{id:'creation-key',type:'password',value:creationKey,placeholder:'Only the room owner needs this',maxLength:128,required:true,autocomplete:'off',onInput:v=>creationKey=v});}
 else addField(form,'Invite link or code',{id:'invite-code',value:signup.code,placeholder:'Paste the team invitation',maxLength:1000,required:true,onInput:v=>signup.code=v});
 const b=e('button','primary full',mode==='create'?'Create room':'Join room');b.id='enter';b.type='submit';form.append(b);
 form.onsubmit=async ev=>{ev.preventDefault();if(busy)return;busy=true;b.disabled=true;
  try{
   let body={...signup,accessory:'none'};if(mode==='create'&&cloudConfig.createKeyRequired)body.creationKey=creationKey;
   if(mode==='join'){
    const invite=parseInvite(signup.code);
    if(invite.origin!==location.origin){
     if(desktop){b.textContent='Connecting…';notice('Checking your team hub. This may take up to 30 seconds.');const result=await desktop.setServer(invite.origin,invite.code);if(!result.ok)throw Error(result.error);return;}
     if(!confirm('Open the team hub at '+invite.origin+'?'))return;
     location.assign(invite.origin+'/?code='+invite.code);return;
    }
    body.code=invite.code;
   }
   const result=await api(mode==='create'?'rooms':'join',{method:'POST',auth:false,body});token=result.token;creationKey='';delete result.token;localStorage.setItem(TOKEN,token);acceptState(result);showPanel('');showTip('Hello, '+result.me.dogName+'!');startPolling();
  }catch(err){notice(err.message,true);}finally{busy=false;b.disabled=false;b.textContent=mode==='create'?'Create room':'Join room';}};
 content.append(form,e('p','muted','Private invite-only room · Up to 10 people'));
}
function targetPicker(){
 const peers=state.members.filter(m=>m.id!==state.me.id);
 const n=select([...peers.map(m=>[m.id,m.dogName+' · '+(!m.online?'Offline':STATUS[m.status])]),[ALL_DOGS,'All dogs']],selected);
 n.id='recipient';n.setAttribute('aria-label','Teammate');n.disabled=!peers.length;
 n.onchange=()=>{selected=n.value;renderPanel();};
 return n;
}
function eligible(m){return m.id!==state.me.id&&!['focus','meeting'].includes(m.status);}
function recipientAvailable(){return selected===ALL_DOGS?state.members.some(eligible):state.members.some(m=>m.id===selected&&eligible(m));}
function infoEmpty(text){const v=e('div','empty');v.append(e('span','','♡'),e('div','',text));return v;}
function renderInteraction(){
 title(tab==='message'?'Message':'Little interactions',[button('History','bare',()=>showPanel('history'))]);
 const peers=state.members.filter(m=>m.id!==state.me.id);
 if(!peers.length){content.append(infoEmpty('Invite someone to your room first.'),button('Invite teammate','primary full',()=>showPanel('team')));return;}
 content.append(targetPicker());
 const target=state.members.find(m=>m.id===selected), allowed=recipientAvailable()&&!busy;
 if(selected===ALL_DOGS){
  const count=peers.filter(eligible).length,skipped=peers.length-count;
  content.append(e('p',count?'group-hint':'disabled-hint',count?(count+' recipient'+(count===1?'':'s')+(skipped?' · '+skipped+' busy skipped':'')+' · Offline dogs can read later'):'All other dogs are busy right now.'));
 }else if(!recipientAvailable())content.append(e('p','disabled-hint',(target?.dogName||'That dog')+' is busy right now.'));
 if(tab==='message'){
  const form=e('form'), input=e('textarea');input.id='message';input.maxLength=140;input.placeholder='A little note…';input.value=draft;input.disabled=!allowed;input.setAttribute('aria-label','Message text');
  const footer=e('div','compose-footer'), counter=e('span','counter',draft.length+'/140'), sendButton=e('button','primary','Send');sendButton.type='submit';sendButton.disabled=!allowed||!draft.trim();input.oninput=()=>{draft=input.value;counter.textContent=draft.length+'/140';sendButton.disabled=!allowed||!draft.trim();};footer.append(counter,sendButton);form.append(input,footer);form.onsubmit=ev=>{ev.preventDefault();if(draft.trim())send('message',draft);};content.append(form);
 }else{
  const grid=e('div','action-grid');for(const [key,[emoji,label]] of Object.entries(ACTIONS)){if(key==='message')continue;const b=e('button','action-card');b.type='button';b.title=label;b.append(e('span','emoji',emoji),e('span','',label));b.disabled=!allowed;b.onclick=()=>send(key);grid.append(b);}content.append(grid);
 }
}
async function send(type,text){
 if(busy||!recipientAvailable())return;busy=true;const to=selected;renderPanel();
 try{const {event}=await api('events',{method:'POST',body:{to,type,text}});state.events.push(event);if(type==='message')draft='';play(type);showTip(ACTIONS[type][0]+' '+(event.to===ALL_DOGS?'Sent to '+event.recipientCount+' dog'+(event.recipientCount===1?'':'s')+(event.skippedCount?' · '+event.skippedCount+' busy skipped':''):'Sent to '+event.toName));showPanel('');}
 catch(err){notice(err.message,true);}
 finally{busy=false;if(tab==='message'||tab==='actions')renderPanel(true);}
}
async function update(body){
 if(busy)return false;busy=true;try{const next=await api('profile',{method:'PATCH',body});acceptState(next);return true;}catch(err){notice(err.message,true);return false;}finally{busy=false;}
}
function memberRow(m,isStatic=false){
 const row=e(isStatic?'div':'button','member-row'+(isStatic?' static':''));if(!isStatic){row.type='button';row.title='Message '+m.dogName;row.onclick=()=>{selected=m.id;showPanel('message');};}
 const info=e('div','member-info');info.append(e('strong','',m.dogName+(m.id===state.me.id?' (you)':'')),e('small','',breedLabel(m.breed)+' · '+(m.online?STATUS[m.status]:'Offline')));row.append(avatar(m),info,statusDot(m));return row;
}
function inviteOrigin(){return state.room.hubUrl||location.origin;}
function inviteText(){return 'Take a break\nHub: '+inviteOrigin()+'\nInvite code: '+state.room.code+'\nJoin: '+inviteOrigin()+'/?code='+state.room.code;}
async function copyInvite(){
 try{if(desktop?.copyText)await desktop.copyText(inviteText());else await navigator.clipboard.writeText(inviteText());showTip('Invite copied');notice('Invite details copied.');}
 catch{notice('Join: '+inviteOrigin()+'/?code='+state.room.code);}
}
function renderTeam(){
 title('Team room',[button('Settings','bare',()=>showPanel('settings'))]);
 const roomLine=e('div','room-line');roomLine.append(e('strong','',state.room.name),button('Copy invite','secondary',copyInvite));content.append(roomLine);
 const l=e('div','statusline');l.append(e('span','dot '+(connected?'available':'')),e('span','',state.members.length+'/10 members · '+state.members.filter(m=>m.online).length+' online'));content.append(l);
 if(['127.0.0.1','localhost','[::1]'].includes(new URL(inviteOrigin()).hostname))content.append(e('p','muted local-hub-hint','Local test hub · For teammates, connect to a shared hub.'));
 const list=e('div','member-list');for(const m of [...state.members].sort((a,b)=>a.id===state.me.id?-1:b.id===state.me.id?1:0))list.append(memberRow(m,m.id===state.me.id));content.append(list);
 const r=e('div','status-select');r.append(e('label','','My status'));const s=select(Object.entries(STATUS),state.me.status);s.id='status-select';s.setAttribute('aria-label','My status');s.onchange=async()=>{if(await update({status:s.value})){showTip(STATUS[s.value]);renderPanel();}};r.append(s);content.append(r);
}
function optionPicker(parent){
 const breeds=e('div','breed-grid');
 for(const [id,label,full] of BREEDS){const b=button('','breed-card'+(custom.breed===id?' selected':''),()=>{custom.breed=id;optionPicker(parent);animate();});b.dataset.breed=id;b.title=full;b.setAttribute('aria-label',full);b.setAttribute('aria-pressed',String(custom.breed===id));const c=e('canvas');c.width=96;c.height=104;c.setAttribute('aria-hidden','true');drawDog(c,id,'none','available',{scene:'idle',frame:0});b.append(c,e('span','',label));breeds.append(b);}
 const acc=e('div','accessory-grid');for(const [id,label] of ACC){const b=button(label,'accessory'+(custom.accessory===id?' selected':''),()=>{custom.accessory=id;optionPicker(parent);animate();});b.setAttribute('aria-pressed',String(custom.accessory===id));acc.append(b);}
 parent.replaceChildren(e('label','','Breed'),breeds,e('label','','Accessory'),acc);
}
function renderSettings(){
 title('Customize buddy',[button('Back','bare',()=>showPanel('team'))]);if(!custom)custom={dogName:state.me.dogName,breed:state.me.breed||'teddy',accessory:state.me.accessory};
 const form=e('form');addField(form,'Dog’s name',{id:'custom-dog-name',value:custom.dogName,maxLength:24,required:true,onInput:v=>custom.dogName=v});const options=e('div');optionPicker(options);form.append(options);const b=e('button','primary full','Save changes');b.type='submit';form.append(b);form.onsubmit=async ev=>{ev.preventDefault();b.disabled=true;try{if(await update(custom)){showTip('Looking good!');showPanel('');}}finally{b.disabled=false;}};content.append(form);
 const foot=e('div','settings-foot');if(state.room.ownerId===state.me.id)foot.append(button('Manage members','bare',()=>showPanel('manage')));if(desktop)foot.append(button('Change hub','bare',()=>showPanel('server')),button('Quit','bare',()=>desktop.quit()));foot.append(button('Leave room','bare danger',leave));content.append(foot);
}
function renderHistory(){
 title('Little moments',[button('Back','bare',()=>showPanel('message'))]);markRead();
 if(!state.events.length){content.append(infoEmpty('No little moments yet.'));return;}
 for(const ev of [...state.events].reverse().slice(0,30)){const item=e('div','hist-row'),t=e('div','hist-text'),label=ev.to===ALL_DOGS?(ev.from===state.me.id?'You → All dogs ('+ev.recipientCount+')':ev.fromName+' → All dogs'):(ev.from===state.me.id?'You → '+ev.toName:ev.fromName+' → You');t.append(e('strong','',label),e('p','',ev.type==='message'?ev.text:ACTIONS[ev.type][1]));const time=e('time','',new Date(ev.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));time.dateTime=new Date(ev.at).toISOString();item.append(e('span','emoji',ACTIONS[ev.type][0]),t,time);content.append(item);}
}
function renderManage(){
 title('Manage members',[button('Back','bare',()=>showPanel('settings'))]);if(state.room.ownerId!==state.me.id){showPanel('team');return;}
 content.append(e('p','muted','Remove unused seats to make room for teammates.'));
 const others=state.members.filter(m=>m.id!==state.me.id);if(!others.length){content.append(infoEmpty('No other members yet.'));return;}
 for(const m of others){const r=memberRow(m,true);r.append(button('Remove','bare danger',async()=>{if(!confirm('Remove '+m.dogName+' from this room?'))return;try{acceptState(await api('remove',{method:'POST',body:{memberId:m.id}}));renderPanel();}catch(err){notice(err.message,true);}}));content.append(r);}
}
function renderServer(){
 title('Connect to hub',[button('Back','bare',()=>showPanel(state?'settings':'setup'))]);content.append(e('p','intro','Enter your team’s trusted hub address.'));
 const form=e('form'),input=addField(form,'Hub address',{type:'url',value:location.origin,required:true,placeholder:'https://your-hub.example'}),b=e('button','primary full','Connect');b.type='submit';form.append(b);
 form.onsubmit=async ev=>{ev.preventDefault();if(b.disabled)return;const address=input.value;b.disabled=input.disabled=true;b.textContent='Connecting…';notice('Checking your team hub. This may take up to 30 seconds.');try{const result=await desktop.setServer(address);if(!result.ok){notice(result.error,true);}else{notice('Connected. Opening your team hub…');}}catch(err){notice(err.message,true);}finally{b.disabled=input.disabled=false;b.textContent='Connect';}};content.append(form,e('p','muted','Use HTTPS on shared networks.'));
}
async function leave(){if(!confirm('Leave this team room? Your membership and interactions will be removed.'))return;try{await api('leave',{method:'POST'});clearSession();}catch(err){notice(err.message,true);}}
$('message-button').onclick=()=>toggle('message');$('action-button').onclick=()=>toggle('actions');$('team-button').onclick=()=>toggle('team');$('dismiss').onclick=()=>showPanel('');$('inbox').onclick=()=>showPanel('history');
const pet=$('pet-button');
pet.oncontextmenu=ev=>{ev.preventDefault();showPanel(state?'settings':'setup');};
pet.onkeydown=ev=>{if(ev.key==='ContextMenu'||(ev.shiftKey&&ev.key==='F10')){ev.preventDefault();showPanel(state?'settings':'setup');}else if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();play();showTip('Good dog! ♡');}};
pet.addEventListener('pointerdown',ev=>{if(ev.button!==0)return;press={x:ev.screenX,y:ev.screenY,lastX:ev.screenX,browserX:browserPos.x,browserY:browserPos.y};pet.setPointerCapture(ev.pointerId);});
pet.addEventListener('pointermove',ev=>{
 if(!press)return;const dx=ev.screenX-press.x,dy=ev.screenY-press.y;
 if(!dragging&&Math.hypot(dx,dy)<4)return;
 if(!dragging){dragging=true;document.body.classList.add('dragging');desktop?.dragStart();}
 if(Math.abs(ev.screenX-press.lastX)>1)dragDir=ev.screenX>press.lastX?1:-1;press.lastX=ev.screenX;
 if(desktop)desktop.dragMove(dx,dy);else{
  const limitX=Math.max(0,(innerWidth-$('pet-ui').offsetWidth)/2),limitY=Math.max(0,(innerHeight-$('pet-ui').offsetHeight)/2);
  browserPos.x=Math.max(-limitX,Math.min(limitX,press.browserX+dx));browserPos.y=Math.max(-limitY,Math.min(limitY,press.browserY+dy));
  $('pet-ui').style.translate=browserPos.x+'px '+browserPos.y+'px';
 }
 animate();
});
function endPress(ev){if(!press)return;const was=dragging;if(was){desktop?.dragEnd();document.body.classList.remove('dragging');}else if(ev.type==='pointerup'){play();showTip('Good dog! ♡');}press=null;dragging=false;animate();}
for(const event of ['pointerup','pointercancel','lostpointercapture'])pet.addEventListener(event,endPress);window.addEventListener('blur',()=>endPress({type:'blur'}));
window.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&tab)showPanel('');});
window.addEventListener('storage',ev=>{if(ev.key===TOKEN&&ev.newValue!==token)location.reload();});
function resize(){if(!desktop?.resize)return;const h=Math.ceil($('pet-ui').getBoundingClientRect().height)+2;if(h!==lastSize){lastSize=h;desktop.resize(h);}}
if(desktop){document.documentElement.classList.add('desktop');desktop.onOpenPanel?.(key=>showPanel(key));new ResizeObserver(resize).observe($('pet-ui'));}
(async()=>{
 const code=new URLSearchParams(location.search).get('code');if(code){mode='join';signup.code=code.slice(0,12);}
 try{cloudConfig=await api('health',{auth:false});}catch{}
 if(token){await sync();if(token)startPolling();if(!state)showPanel('setup');}else showPanel('setup');resize();
})();
