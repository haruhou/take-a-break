'use strict';
// Original animated teddy sprite, reused with its owner's approval.
// Nine approved sprite designs use the same front sitting pose and a two-frame side gallop.
window.DOG_BREEDS=Object.freeze([
 ['teddy','Teddy','Teddy (Toy Poodle)'],
 ['bichon','Bichon','Bichon Frisé'],
 ['dachshund','Dachshund','Dachshund'],
 ['dalmatian','Dalmatian','Dalmatian'],
 ['golden','Golden','Golden Retriever'],
 ['corgi','Corgi','Pembroke Welsh Corgi'],
 ['shiba','Shiba','Shiba Inu'],
 ['beagle','Beagle','Beagle'],
 ['frenchie','Frenchie','French Bulldog'],
 ['shepherd','Shepherd','German Shepherd']
]);
const original=new Image();
original.onload=()=>window.dispatchEvent(new Event('dog-sprite-ready'));
original.src=window.TAKE_A_BREAK_TEDDY_SOURCE||'/teddy-sprites.png';
const originalScenes={idle:[0,6],run:[1,8],wave:[3,4],jump:[4,5],pat:[5,8],tilt:[6,6],paws:[7,6],sleep:[8,6],look:[9,8]};
function accessoryLayer(p,accessory,{cx=24,topy=4,neck=28,eyeY=15,run=false}={}){
 const {R,P}=p,edge='#46362e';
 if(accessory==='bow'){const x=cx+5,y=topy+1;P([[x-5,y],[x,y+1],[x+4,y],[x+5,y+6],[x,y+5],[x-5,y+6]],edge);R(x-4,y+1,4,4,'#d9969e');R(x+1,y+1,3,4,'#d9969e');R(x-1,y+2,2,2,'#ad596a');}
 if(accessory==='tie'){const x=cx,y=neck;R(x-3,y,6,3,edge);R(x-2,y+3,4,8,edge);R(x-1,y+1,2,2,'#88a8bc');R(x-1,y+3,2,7,'#7897ab');R(x-2,y+9,4,2,'#88a8bc');}
 if(accessory==='bandana'){const x=cx,y=neck;P([[x-8,y],[x+8,y],[x+7,y+4],[x,y+9],[x-7,y+4]],edge);P([[x-6,y+1],[x+6,y+1],[x+6,y+3],[x,y+7],[x-6,y+3]],'#bd8060');R(x-4,y+1,8,2,'#e4aa85');}
 if(accessory==='glasses'){const x=cx,y=eyeY-1;if(run){R(x-3,y,8,1,edge);R(x-3,y,1,6,edge);R(x+4,y,1,6,edge);R(x-3,y+5,8,1,edge);R(x-8,y+1,5,1,edge);}else{for(const u of [x-10,x+2]){R(u,y,8,1,edge);R(u,y,1,7,edge);R(u+7,y,1,7,edge);R(u,y+6,8,1,edge);}R(x-2,y+2,4,1,edge);}}
}
function drawOriginal(canvas,accessory,status,motion){
 if(!original.complete||!original.naturalWidth)return false;
 const g=canvas.getContext('2d');g.clearRect(0,0,canvas.width,canvas.height);g.imageSmoothingEnabled=false;
 let scene=motion.scene||'idle';if(scene==='idle'&&(status==='focus'||status==='meeting'))scene='sleep';
 const [row,n]=originalScenes[scene]||originalScenes.idle;const f=(((motion.frame||0)%n)+n)%n;
 // Both running directions are separate, hand-animated frames from the sprite.
 const sy=(scene==='run'&&motion.dir<0?2:row)*208;
 g.drawImage(original,f*192,sy,192,208,0,0,canvas.width,canvas.height);
 if(accessory!=='none'){g.save();g.scale(canvas.width/48,canvas.height/52);const p={R:(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);},P:(points,c)=>{g.fillStyle=c;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();}};
 if(scene==='run'){if(motion.dir<0){g.translate(48,0);g.scale(-1,1);}accessoryLayer(p,accessory,{cx:34,topy:5,neck:27,eyeY:16,run:true});}
 else{const jump=scene==='jump'?-[0,3,7,3,0][f]:0;g.translate(0,jump);accessoryLayer(p,accessory,{cx:24,topy:5,neck:27,eyeY:17});}
 g.restore();}
 return true;
}

// Each approved picture contains three rows of dogs, each with one seated pose
// and two mutually consistent gallop poses. Draw them on the same 48×52 pixel
// grid used in the reviewed standalone preview. This keeps the original art.
const sheets=['/breeds-a.png','/breeds-b.png','/breeds-c.png'];
const groups=[['bichon','dachshund','dalmatian'],['golden','corgi','shiba'],['beagle','frenchie','shepherd']];
const art=Object.create(null);
const smallCanvas=makeCanvas(48,52);
const pix=smallCanvas.getContext('2d',{willReadFrequently:true});
pix.imageSmoothingEnabled=false;
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function frameCrop(img,row,col){
 const xb=[0,.312,.653,1],x=Math.round(xb[col]*img.width),y=Math.round(row*img.height/3),w=Math.round(xb[col+1]*img.width)-x,h=Math.round((row+1)*img.height/3)-y;
 const c=makeCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,x,y,w,h,0,0,w,h);
 const {data:d}=g.getImageData(0,0,w,h);let minx=w,miny=h,maxx=-1,maxy=-1;
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){if(d[(py*w+px)*4+3]>90){minx=Math.min(minx,px);maxx=Math.max(maxx,px);miny=Math.min(miny,py);maxy=Math.max(maxy,py);}}
 if(maxx<0)throw Error('Missing sprite');
 const bw=maxx-minx+1,bh=maxy-miny+1,crop=makeCanvas(bw,bh);
 crop.getContext('2d').drawImage(c,minx,miny,bw,bh,0,0,bw,bh);
 return {c:crop,w:bw,h:bh};
}
function normalize(f,scale,base=48){
 const w=Math.max(1,Math.round(f.w*scale)),h=Math.max(1,Math.round(f.h*scale)),x=Math.round((48-w)/2),y=base-h;
 const c=makeCanvas(48,52),g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(f.c,x,y,w,h);
 return {c,w,h,x,y};
}
// Local sprite assets load only from the hub, and never from a third party.
sheets.forEach((src,group)=>{
 const img=new Image();
 img.onload=()=>{try{
  for(let row=0;row<3;row++){
   const f=[0,1,2].map(col=>frameCrop(img,row,col));
   const idle=normalize(f[0],Math.min(42/f[0].w,43/f[0].h));
   const scale=Math.min(45/Math.max(f[1].w,f[2].w),37/Math.max(f[1].h,f[2].h));
   art[groups[group][row]]={idle,frames:[normalize(f[1],scale,46),normalize(f[2],scale,46)]};
  }
 }finally{window.dispatchEvent(new Event('dog-sprite-ready'));}};
 img.src=src;
});
// Custom accessory anchors follow the eye and neck positions in the approved artwork.
const anchors={
 bichon:{eye:21,neck:33,head:5},dachshund:{eye:21,neck:30,head:5},dalmatian:{eye:17,neck:29,head:5},
 golden:{eye:15,neck:27,head:5},corgi:{eye:21,neck:32,head:7},shiba:{eye:19,neck:30,head:5},
 beagle:{eye:17,neck:28,head:5},frenchie:{eye:22,neck:32,head:6},shepherd:{eye:21,neck:33,head:5}
};
function pixelAccessory(g,accessory,opts){
 const p={R:(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);},P:(points,c)=>{g.fillStyle=c;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();}};
 accessoryLayer(p,accessory,opts);
}
function drawNew(c,breed,accessory,status,m){
 const a=art[breed];if(!a){drawOriginal(c,accessory,status,m);return;}
 const scene=m.scene||'idle',f=m.frame||0,run=scene==='run';
 const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.imageSmoothingEnabled=false;
 pix.clearRect(0,0,48,52);pix.save();pix.imageSmoothingEnabled=false;
 if(run&&m.dir<0){pix.translate(48,0);pix.scale(-1,1);}
 if(run){
  const step=f%4,d=[0,-2,-1,-2][step],sprite=a.frames[step%2];
  pix.drawImage(sprite.c,0,d);
  if(accessory!=='none')pixelAccessory(pix,accessory,{cx:34,topy:sprite.y+1+d,neck:sprite.y+14+d,eyeY:sprite.y+9+d,run:true});
 }else{
  const jump=scene==='jump'?[0,4,8,5,1,0][f%6]:0;
  const pat=['pat','wave','paws'].includes(scene),sleep=scene==='sleep'||status==='focus'||status==='meeting';
  const dy=jump? -jump:pat?[0,-1,-2,-1,0,0][f%6]:sleep?1:[0,0,0,0,-1,-1,0,0][f%8];
  const stretch=pat&&f%6===2?1:0;
  const dx=scene==='tilt'?[0,1,1,0,-1,-1][f%6]:0;
  pix.drawImage(a.idle.c,dx,dy+stretch,48,52-stretch);
  const o=anchors[breed]||anchors.bichon;
  if(accessory!=='none')pixelAccessory(pix,accessory,{cx:24+dx,topy:Math.max(a.idle.y,o.head)+dy,neck:o.neck+dy,eyeY:o.eye+dy});
  if(pat&&f%6>=2&&f%6<=3){pix.fillStyle='#c9858b';pix.fillRect(42,6,2,2);pix.fillRect(45,6,2,2);pix.fillRect(42,8,5,2);pix.fillRect(43,10,3,1);pix.fillRect(44,11,1,1);}
  if(sleep){pix.fillStyle='#aaa39c';pix.font='bold 7px monospace';pix.fillText('z',40,10-f%4);}
 }
 pix.restore();g.drawImage(smallCanvas,0,0,c.width,c.height);
}
window.drawDog=function(c,breed='teddy',accessory='none',status='available',motion={}){
 if(!c)return;
 if(breed==='teddy'||!art[breed]){drawOriginal(c,accessory,status,motion);return;}
 drawNew(c,breed,accessory,status,motion);
};
window.dogSpriteReady=breed=>breed==='teddy'?original.complete&&original.naturalWidth>0:!!art[breed];
