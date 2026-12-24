'use strict';
// Original, layered pixel illustration. No external/private assets.
// Palette changes are visual only; accessories use independent layers.
window.drawDog = function drawDog(canvas, color='biscuit', accessory='none', status='available') {
  if(!canvas) return;
  const g=canvas.getContext('2d'); g.clearRect(0,0,64,64);g.imageSmoothingEnabled=false;
  const palettes={biscuit:['#c58e5c','#9d653e','#f3c888','#f9e4bd'],cream:['#f3e2bd','#c6a579','#fff4d8','#fffaeb'],cocoa:['#986448','#67432f','#b98365','#e5c2a0'],charcoal:['#777a7e','#45494d','#9a9d9e','#d9d7cc'],peach:['#df9d91','#aa665e','#f2b8a5','#f7d7bb'],sage:['#8fa581','#637a62','#b8c59b','#e4e8bd']};
  const [fur,dark,light,belly]=palettes[color]||palettes.biscuit; const ink='#413a35';
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  // stepped silhouette: tail, seated body, paws, head, floppy ears
  r(43,40,7,10,ink);r(47,36,7,10,ink);r(49,37,4,7,fur);r(45,42,4,7,dark);
  r(20,33,25,22,ink);r(17,38,31,17,ink);r(20,55,25,3,ink);r(19,40,27,14,fur);r(23,34,19,21,fur);r(26,38,14,15,belly);r(21,48,5,5,dark);r(38,48,7,5,dark);
  r(15,50,13,9,ink);r(36,50,13,9,ink);r(17,51,9,6,light);r(38,51,9,6,light);r(20,54,1,3,dark);r(23,54,1,3,dark);r(41,54,1,3,dark);r(44,54,1,3,dark);
  r(14,10,36,27,ink);r(11,15,42,17,ink);r(19,6,26,4,ink);r(17,8,30,3,fur);r(15,12,34,24,fur);r(13,17,38,14,fur);r(20,9,24,6,light);r(23,15,18,5,fur);
  r(8,13,11,21,ink);r(5,17,10,21,ink);r(7,38,9,3,ink);r(10,15,7,18,dark);r(7,19,7,17,dark);r(9,35,5,3,dark);r(11,17,3,9,fur);
  r(45,13,11,21,ink);r(49,17,10,21,ink);r(48,38,9,3,ink);r(47,15,7,18,dark);r(50,19,7,17,dark);r(50,35,5,3,dark);r(50,17,3,9,fur);
  r(21,27,22,9,belly);r(24,25,16,12,belly);r(26,36,12,2,belly);
  if(status==='focus'||status==='meeting'){r(20,22,5,1,ink);r(39,22,5,1,ink);r(21,21,3,1,ink);r(40,21,3,1,ink);}
  else{r(21,19,4,6,ink);r(39,19,4,6,ink);r(22,20,1,2,'#fffbed');r(40,20,1,2,'#fffbed');}
  r(17,26,4,2,'#d79787');r(43,26,4,2,'#d79787');r(29,27,6,3,ink);r(30,30,4,1,ink);r(31,31,2,3,ink);r(28,34,8,1,ink);r(30,35,4,2,'#d79787');
  if(accessory==='bow'){r(39,5,8,7,ink);r(49,5,8,7,ink);r(46,7,4,5,ink);r(40,6,6,5,'#eaa4a9');r(50,6,6,5,'#eaa4a9');r(46,8,4,3,'#c8667e');}
  if(accessory==='tie'){r(29,38,6,4,ink);r(31,42,3,9,ink);r(29,49,7,3,ink);r(30,39,4,2,'#6a9aab');r(32,42,1,8,'#8ab8c3');r(30,49,5,2,'#6a9aab');}
  if(accessory==='bandana'){r(20,36,24,4,ink);r(23,40,18,4,ink);r(27,44,10,4,ink);r(21,37,22,2,'#d08059');r(24,40,16,3,'#e7a96d');r(28,43,8,3,'#d08059');}
  if(accessory==='glasses'){r(17,18,13,1,ink);r(17,18,1,9,ink);r(29,18,1,9,ink);r(17,26,13,1,ink);r(34,18,13,1,ink);r(34,18,1,9,ink);r(46,18,1,9,ink);r(34,26,13,1,ink);r(30,21,4,1,ink);}
};
