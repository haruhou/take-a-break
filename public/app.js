'use strict';
const $=id=>document.getElementById(id);
const colors=['biscuit','cream','cocoa','charcoal','peach','sage'];
const accessories=[['none','None'],['bow','Bow'],['tie','Tie'],['bandana','Bandana'],['glasses','Glasses']];
const statuses={available:['Available','Ready for a little break.'],focus:['Focus','Taking a quiet little nap.'],meeting:['Meeting','Busy with the humans.'],break:['On a break','A well-deserved little pause.']};
const actions={coffee:['☕','Coffee?','invited you for coffee'],lunch:['🍱','Lunch?','invited you to lunch'],highfive:['🙌','High five','sent you a high five'],pat:['🦴','Dog treat','sent your dog a treat'],stretch:['🌿','Stretch','invited you to stretch'],hello:['👋','Say hi','said hello'],message:['💬','Message','sent you a message']};
const TOKEN='take-a-break.session.v1';
const desktop=window.takeABreak;
const petMode=new URLSearchParams(location.search).has('pet');
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
let token=localStorage.getItem(TOKEN), state=null, selected=null, mode='create', appearance={color:'biscuit',accessory:'bow'}, custom={}, lastEvents=null, syncTimer, syncing=false, busy=false, toastTimer, bubbleTimer;
const text=(id,value)=>{$(id).textContent=value;};
const visible=(id,on)=>{$(id).hidden=!on;};
function notify(msg){text('toast',msg);visible('toast',true);clearTimeout(toastTimer);toastTimer=setTimeout(()=>visible('toast',false),3500);}
function setNotice(msg,bad=false){text('action-notice',msg);$('action-notice').classList.toggle('bad',bad);}
function setConnected(online){text('connection',online?'Connected':'Reconnecting…');$('connection').prepend(el('i'));$('connection').classList.toggle('online',online);}
async function api(route,{method='GET',body,auth=true}={}){
 const headers={'Content-Type':'application/json'};if(auth&&token)headers.Authorization='Bearer '+token;
 const res=await fetch('/api/'+route,{method,headers,...(body?{body:JSON.stringify(body)}:{})}); const json=await res.json();
 if(!res.ok){const e=new Error(json.error||'Could not connect.');e.status=res.status;throw e;}return json;
}
function showSetup(){visible('onboarding',true);visible('desk',false);visible('companion',false);drawDog($('welcome-dog'),appearance.color,appearance.accessory);}
function setMode(next){mode=next;$('join-mode').classList.toggle('active',next==='join');$('create-mode').classList.toggle('active',next==='create');visible('room-label',next==='create');visible('code-label',next==='join');$('room-name').required=next==='create';$('invite-code').required=next==='join';text('enter',next==='create'?'Create my room':'Join team room');$('enter').append(el('span','','→'));}
function picker(prefix,choice,draw){
 const colorWrap=$(prefix+'-colors'), accWrap=$(prefix+'-accessories');colorWrap.replaceChildren();accWrap.replaceChildren();
 for(const color of colors){const b=el('button','swatch'+(choice.color===color?' selected':''),choice.color===color?'✓':'');b.type='button';b.dataset.color=color;b.title=color;b.setAttribute('aria-label',color);b.setAttribute('aria-pressed',String(choice.color===color));b.onclick=()=>{choice.color=color;picker(prefix,choice,draw);draw();};colorWrap.append(b);}
 for(const [acc,label] of accessories){const b=el('button','accessory'+(choice.accessory===acc?' selected':''),label);b.type='button';b.setAttribute('aria-pressed',String(choice.accessory===acc));b.onclick=()=>{choice.accessory=acc;picker(prefix,choice,draw);draw();};accWrap.append(b);}
}
function avatar(member){const wrap=el('div','avatar');const c=el('canvas','dog-canvas');c.width=c.height=64;c.setAttribute('aria-hidden','true');wrap.append(c);drawDog(c,member.color,member.accessory,member.status);return wrap;}
function pulse(canvas){canvas.classList.remove('excited');void canvas.offsetWidth;canvas.classList.add('excited');setTimeout(()=>canvas.classList.remove('excited'),800);}
function bubble(msg){const bid=petMode?'mini-bubble':'pet-bubble',cid=petMode?'mini-dog':'my-dog';text(bid,msg);pulse($(cid));clearTimeout(bubbleTimer);bubbleTimer=setTimeout(()=>text(bid,petMode?'hello!':'woof!'),5500);}
function onEvents(){
 const all=state.events, current=new Set(all.map(e=>e.id));
 if(lastEvents){const newEvent=all.filter(e=>e.to===state.me.id&&!lastEvents.has(e.id)).at(-1);
  if(newEvent&&['available','break'].includes(state.me.status)){const message=newEvent.type==='message'?newEvent.text:actions[newEvent.type][0]+' '+newEvent.fromName+' '+actions[newEvent.type][2];bubble(newEvent.type==='message'?newEvent.fromName+': '+message:message);}
 }lastEvents=current;
}
function render(){
 const {room,me,members,events}=state;
 if(petMode){visible('onboarding',false);visible('desk',false);visible('companion',true);text('mini-name',me.dogName);text('mini-state',me.status==='focus'?'💤':me.status==='meeting'?'🗓':me.status==='break'?'☕':'');drawDog($('mini-dog'),me.color,me.accessory,me.status);$('mini-dog').classList.toggle('sleeping',me.status==='focus');onEvents();return;}
 visible('onboarding',false);visible('companion',false);visible('desk',true);setConnected(true);
 text('room-title',room.name);text('member-count',members.length+' / '+room.capacity+' members');text('online-count',members.filter(m=>m.online).length+' online');
 text('greeting','Hey, '+me.name+'!');text('greeting-sub','A little room for a little break.');text('pet-title',me.dogName);text('dog-mood',statuses[me.status][1]);
 const mood=$('mood-pill');mood.className='mood-pill '+me.status;mood.replaceChildren(el('i'),document.createTextNode(statuses[me.status][0]));drawDog($('my-dog'),me.color,me.accessory,me.status);$('my-dog').classList.toggle('sleeping',me.status==='focus');
 if(!members.some(m=>m.id===selected&&m.id!==me.id))selected=members.find(m=>m.id!==me.id)?.id||null;
 const roster=$('roster');roster.replaceChildren();
 for(const m of [...members].sort((a,b)=>a.id===me.id?-1:b.id===me.id?1:0)){
  const b=el('button','person'+(m.id===selected?' active':''));const info=el('div','person-info');info.append(el('strong','',m.name+(m.id===me.id?' (you)':'')),el('small','',m.dogName+' · '+(m.online?statuses[m.status][0]:'Offline')));
  b.append(avatar(m),info,el('span','dot '+(m.online?m.status:'offline')));b.onclick=()=>{if(m.id===me.id)openCustomize();else{selected=m.id;setNotice('');render();}};b.setAttribute('aria-label',m.name+', '+(m.online?statuses[m.status][0]:'Offline'));roster.append(b);
 }
 const sb=$('statuses');sb.replaceChildren();for(const [key,[label]] of Object.entries(statuses)){const b=el('button','status-button'+(me.status===key?' selected':''));b.append(el('span','dot '+key),document.createTextNode(label));b.setAttribute('aria-pressed',String(me.status===key));b.onclick=async()=>{try{await update({status:key});notify('Status: '+label);}catch(e){notify(e.message);}};sb.append(b);}
 const target=members.find(m=>m.id===selected), available=target&&!['focus','meeting'].includes(target.status);
 text('recipient-caption',target?(available?'Send a little something to '+target.name+'.':target.name+' is busy. Give them a little space.'):'Invite a teammate to start interacting.');
 const sp=$('selected-person');sp.hidden=!target;sp.replaceChildren();if(target){sp.append(avatar(target),document.createTextNode(target.name+' · '+(target.online?statuses[target.status][0]:'Offline')));}
 const wrap=$('actions');wrap.replaceChildren();for(const [key,[icon,title]] of Object.entries(actions)){if(key==='message')continue;const b=el('button','action');b.append(el('span','',icon),document.createTextNode(title));b.disabled=!available||busy;b.onclick=()=>send(key);wrap.append(b);}
 $('message').disabled=!available||busy;$('message-form').querySelector('button').disabled=!available||busy;
 const list=$('activity');list.replaceChildren();if(!events.length){const empty=el('div','empty');empty.append(el('span','empty-mark','♡'),document.createTextNode('Nothing here yet. Your little moments will appear here.'));list.append(empty);}else{for(const event of [...events].reverse()){const row=el('div','event');const info=el('div','event-text');const incoming=event.to===me.id;const [icon,title]=actions[event.type];info.append(el('strong','',incoming?event.fromName+' → You':'You → '+event.toName),el('p','',event.type==='message'?event.text:title));const time=el('time','',new Date(event.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}));time.dateTime=new Date(event.at).toISOString();row.append(el('div','event-icon',icon),info,time);list.append(row);}}
 onEvents();
}
async function synchronize(){
 if(!token||syncing||busy)return;syncing=true;
 try{state=await api('state');render();}catch(e){if(e.status===401){resetSession();notify('Session ended. Join your team again.');}else if(!petMode)setConnected(false);else text('mini-bubble','Reconnecting…');}finally{syncing=false;}
}
function startSync(){clearInterval(syncTimer);syncTimer=setInterval(synchronize,2500);}
function resetSession(){localStorage.removeItem(TOKEN);token=null;state=null;selected=null;lastEvents=null;clearInterval(syncTimer);for(const d of document.querySelectorAll('dialog[open]'))d.close();if(petMode){visible('companion',true);text('mini-bubble','Join a room first');}else showSetup();}
async function update(body){if(busy)return;busy=true;try{state=await api('profile',{method:'PATCH',body});render();}finally{busy=false;if(state)render();}}
async function send(type, msg){if(!selected||busy)return;const target=state.members.find(m=>m.id===selected);busy=true;render();try{const {event}=await api('events',{method:'POST',body:{to:selected,type,text:msg}});state.events.push(event);if(type==='message')$('message').value='';setNotice(actions[type][0]+' Sent to '+target.name+'!');bubble('sent!');}catch(e){setNotice(e.message,true);}finally{busy=false;render();}}
function openCustomize(){if(!state)return;const m=state.me;custom={color:m.color,accessory:m.accessory};$('custom-name').value=m.name;$('custom-dog-name').value=m.dogName;text('custom-error','');const preview=()=>drawDog($('custom-dog'),custom.color,custom.accessory);picker('custom',custom,preview);preview();$('custom-dialog').showModal();}
async function copy(value){try{await navigator.clipboard.writeText(value);notify('Invite copied!');}catch{window.prompt('Copy these invite details:',value);}}
function invite(){return 'Take a break\nHub: '+location.origin+'\nInvite code: '+state.room.code+'\nJoin: '+location.origin+'/?code='+state.room.code;}
function openSettings(){if(!state)return;$('hub-address').value=location.origin;$('hub-code').value=state.room.code;const box=$('manage-members');box.replaceChildren();if(state.room.ownerId===state.me.id){box.append(el('h3','','Manage members'));for(const m of state.members.filter(m=>m.id!==state.me.id)){const row=el('div','manage-row');row.append(el('span','',m.name));const b=el('button','','Remove');b.onclick=async()=>{if(!confirm('Remove '+m.name+' from this room?'))return;try{state=await api('remove',{method:'POST',body:{memberId:m.id}});render();$('settings-dialog').close();openSettings();}catch(e){notify(e.message);}};row.append(b);box.append(row);}}$('settings-dialog').showModal();}
async function leave(){if(!confirm('Leave this team room? Your membership and interactions will be removed.'))return;try{await api('leave',{method:'POST'});resetSession();}catch(e){notify(e.message);}}
function openServer(){for(const d of document.querySelectorAll('dialog[open]'))d.close();$('server-url').value=location.origin;text('server-error','');$('server-dialog').showModal();}
function openDesk(){if(desktop)desktop.showDesk();else{if(window.opener&&!window.opener.closed){window.opener.focus();}else window.open('/','take-a-break-desk');}}
$('join-mode').onclick=()=>setMode('join');$('create-mode').onclick=()=>setMode('create');
$('join-form').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('enter').disabled=true;text('setup-error','');try{const result=await api(mode==='create'?'rooms':'join',{method:'POST',auth:false,body:{name:$('name').value,dogName:$('dog-name').value,roomName:$('room-name').value,code:$('invite-code').value,...appearance}});token=result.token;delete result.token;localStorage.setItem(TOKEN,token);state=result;lastEvents=null;render();startSync();}catch(e){text('setup-error',e.message);}finally{busy=false;$('enter').disabled=false;if(state)render();}};
$('custom-form').onsubmit=async e=>{e.preventDefault();try{await update({name:$('custom-name').value,dogName:$('custom-dog-name').value,...custom});$('custom-dialog').close();notify('Your buddy looks great!');}catch(e){text('custom-error',e.message);}};
$('message-form').onsubmit=e=>{e.preventDefault();if($('message').value.trim())send('message',$('message').value);};
$('customize').onclick=openCustomize;$('pet-btn').onclick=()=>bubble('good dog! ♡');$('mini-pat').onclick=()=>bubble('good dog! ♡');
$('copy-code').onclick=()=>copy(invite());$('copy-invite').onclick=()=>copy(invite());$('settings').onclick=openSettings;$('leave').onclick=leave;$('settings-leave').onclick=leave;
$('float').onclick=()=>{if(desktop)desktop.showPet();else window.open('/?pet=1','take-a-break-pet','popup,width=245,height=250');};
$('mini-desk').onclick=openDesk;$('mini-dog').onclick=()=>bubble('hello! ♡');$('mini-close').onclick=()=>{if(desktop)desktop.closePet();else window.close();};
$('switch-server').onclick=openServer;$('setup-server').onclick=openServer;
$('server-form').onsubmit=async e=>{e.preventDefault();try{const result=await desktop.setServer($('server-url').value);if(!result.ok)throw new Error(result.error);}catch(e){text('server-error',e.message);}};
for(const b of document.querySelectorAll('.close-dialog'))b.onclick=()=>b.closest('dialog').close();
window.addEventListener('storage',e=>{if(e.key===TOKEN&&e.newValue!==token)location.reload();});
async function boot(){
 picker('setup',appearance,()=>drawDog($('welcome-dog'),appearance.color,appearance.accessory));drawDog($('welcome-dog'),appearance.color,appearance.accessory);
 if(desktop){visible('setup-server',true);visible('switch-server',true);}
 const params=new URLSearchParams(location.search);if(params.has('code')){setMode('join');$('invite-code').value=params.get('code').slice(0,12);}else setMode('create');
 if(petMode){document.documentElement.classList.add('pet-mode');visible('companion',true);drawDog($('mini-dog'));}else showSetup();
 if(token){await synchronize();if(token)startSync();}else if(petMode)text('mini-bubble','Join a room first');
}
boot();
