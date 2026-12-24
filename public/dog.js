'use strict';
// New, independently drawn layered sprite, with a warm pixel-art palette.
// Different coats and office accessories are rendered at runtime, not baked
// into or derived from any private sprite asset.
const DOG_PALETTES={
 biscuit:['#bf8b5e','#a4754d','#d5a77d','#e7c9a3','#865b3d','#4e392a'],
 cream:['#e8dbc0','#c8b599','#f7ecd7','#fff7e6','#ae9676','#645443'],
 cocoa:['#95654e','#77503d','#b18063','#dab59b','#684634','#493229'],
 charcoal:['#6f7174','#54565b','#919398','#c6c2b9','#48494c','#343337'],
 peach:['#cf9686','#b37b6e','#e8b8a4','#f3d2b8','#9d685a','#59403a'],
 sage:['#91a18a','#758770','#b3c1a5','#e3e5c7','#65775f','#3a493b']
};
window.drawDog=function drawDog(canvas,colour='biscuit',accessory='none',status='available',motion={}){
 if(!canvas)return; const g=canvas.getContext('2d');g.clearRect(0,0,canvas.width,canvas.height);g.imageSmoothingEnabled=false;
 // Art uses a logical 48×52 grid. The preview avatars use the same shape.
 g.save();g.scale(canvas.width/48,canvas.height/52);
 const [fur,shade,highlight,muzzle,deep,outline]=DOG_PALETTES[colour]||DOG_PALETTES.biscuit;const eye='#211c19',tongue='#e78f98';
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
 const span=(x,y,rows,c)=>rows.forEach(([left,w],i)=>R(x+left,y+i,w,1,c));
 const wag=motion.wag??0, blink=motion.blink||status==='focus'||status==='meeting', wave=motion.wave||false, head=motion.tilt||0;
 // Tail: stepped outline and highlight, wagged by a single pixel.
 R(34,42,7,4,outline);R(39,39+wag,4,5,outline);R(40,37+wag,3,4,outline);R(36,43,5,2,deep);R(40,40+wag,2,3,fur);R(41,38+wag,1,2,highlight);
 // Rounded seated torso.
 span(10,24,[[8,12],[6,16],[5,18],[4,20],[3,22],[2,24],[2,24],[1,26],[1,26],[1,26],[1,26],[1,26],[1,26],[1,26],[1,26],[1,26],[1,26],[1,26],[2,24],[3,22],[3,22],[4,20],[6,16],[7,14]],outline);
 R(15,28,18,16,fur);R(13,32,22,12,fur);R(12,35,24,7,fur);R(15,44,18,4,shade);R(14,42,9,5,fur);R(25,42,10,5,fur);
 // Back and side curls.
 R(14,32,3,2,shade);R(13,34,2,4,shade);R(13,39,2,3,highlight);R(16,38,3,3,highlight);R(20,39,3,3,highlight);R(29,38,3,3,highlight);R(32,35,2,3,shade);R(33,41,2,3,deep);R(16,43,4,2,deep);
 // Chest and forepaws.
 R(18,29,12,5,shade);R(19,30,10,6,highlight);R(21,35,6,3,highlight);R(19,34,2,3,fur);R(27,34,2,3,fur);
 R(17,39,7,8,fur);R(25,39,7,8,fur);R(15,45,10,4,outline);R(25,45,10,4,outline);R(16,45,8,2,fur);R(17,47,6,1,highlight);R(26,45,8,2,fur);R(27,47,6,1,highlight);R(23,43,2,6,deep);
 if(wave){R(31,30,7,7,outline);R(32,31,5,5,highlight);R(34,32,1,1,deep);R(36,32,1,1,deep);}
 // Head (a few pixels of side-to-side curiosity on interaction).
 g.save();g.translate(head,0);
 span(7,2,[[12,10],[9,16],[7,20],[5,24],[4,26],[3,28],[2,30],[2,30],[1,32],[1,32],[1,32],[1,32],[1,32],[1,32],[2,30],[2,30],[2,30],[3,28],[4,26],[5,24],[6,22],[7,20],[8,18],[10,14],[12,10]],outline);
 R(15,5,18,16,fur);R(12,8,24,14,fur);R(11,13,26,6,fur);R(17,4,14,3,highlight);R(15,7,17,3,highlight);R(13,10,2,5,shade);R(33,8,3,6,shade);R(17,9,3,2,highlight);R(30,11,3,4,shade);
 // Floppy rounded ears: separate depth/shadow planes.
 R(6,9,7,13,outline);R(5,12,7,9,outline);R(7,22,5,2,outline);R(7,10,5,12,shade);R(6,13,3,7,fur);R(8,10,3,4,highlight);R(9,16,3,6,deep);
 R(35,9,7,13,outline);R(36,12,7,9,outline);R(36,22,5,2,outline);R(36,10,5,12,shade);R(39,13,3,7,fur);R(37,10,3,4,highlight);R(36,16,3,6,deep);
 // Soft muzzle and cheeks.
 R(14,16,20,7,highlight);R(16,20,16,6,muzzle);R(18,18,12,9,muzzle);R(20,26,8,2,highlight);R(13,19,3,3,shade);R(32,19,3,3,shade);
 if(blink){R(16,15,5,1,eye);R(27,15,5,1,eye);R(17,14,3,1,eye);R(28,14,3,1,eye);}
 else{R(17,14,3,4,eye);R(28,14,3,4,eye);R(17,14,1,1,'#fff8eb');R(28,14,1,1,'#fff8eb');}
 R(22,19,4,3,eye);R(23,22,2,2,eye);R(20,23,8,2,eye);R(22,25,4,2,eye);R(23,24,2,3,tongue);R(15,21,2,1,'#dba798');R(31,21,2,1,'#dba798');
 if(accessory==='bow'){R(28,2,7,6,outline);R(35,2,6,6,outline);R(34,4,2,4,outline);R(29,3,5,4,'#d99ba1');R(36,3,4,4,'#d99ba1');R(34,5,2,2,'#b86375');}
 if(accessory==='glasses'){R(14,13,9,1,outline);R(14,13,1,7,outline);R(22,13,1,7,outline);R(14,19,9,1,outline);R(25,13,9,1,outline);R(25,13,1,7,outline);R(33,13,1,7,outline);R(25,19,9,1,outline);R(23,15,2,1,outline);}
 g.restore();
 if(accessory==='tie'){R(21,28,6,3,outline);R(22,31,4,9,outline);R(21,39,6,3,outline);R(22,29,4,2,'#718eaa');R(23,31,2,8,'#86a4b8');R(22,39,4,2,'#718eaa');}
 if(accessory==='bandana'){R(16,28,16,3,outline);R(18,31,12,3,outline);R(20,34,8,3,outline);R(17,29,14,2,'#c68b64');R(19,31,10,2,'#e2ac7e');R(21,34,6,2,'#be7c57');}
 g.restore();
};
