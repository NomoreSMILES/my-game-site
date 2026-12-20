// Miniatures are drawn on a shared low-resolution sprite sheet once, then
// anchored to world coordinates. They never follow the player or change on reload.
let sprites;
function build(){
  const sheet={},ink='#160d2e',steel='#65708f',ice='#c3e5fc';
  let g;
  function make(name,draw){
    const c=document.createElement('canvas');c.width=100;c.height=110;
    g=c.getContext('2d');g.translate(50,106);
    draw();sheet[name]=c;
  }
  function box(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function line(c,w,x,y,u,v){
    const n=Math.max(Math.abs(x-u),Math.abs(y-v),1);
    for(let j=0;j<=n;j++)box(c,Math.round(x+(u-x)*j/n)-Math.floor(w/2),Math.round(y+(v-y)*j/n)-Math.floor(w/2),w,w);
  }
  function disc(c,x,y,r){
    for(let j=-r;j<=r;j++){
      const a=Math.floor(Math.sqrt(r*r-j*j));
      box(c,x-a,y+j,a*2+1,1);
    }
  }
  const shadow=w=>{box('#130b29aa',-w,-1,2*w,2);box('#190d3077',-w+3,1,2*w-6,1)};
  function glass(x,y,r){
    disc(ink,x,y,r);disc(steel,x,y,r-1);disc('#172041',x,y,r-2);
    disc('#393171',x,y,r-3);disc('#111532',x+1,y+1,r-4);
    box('#71bfff',x-2,y-3,3,2);box('#e4fdff',x-3,y-2,2,2);box('#b477cf',x+2,y+2,1,1);
  }
  make('camera',()=>{
    shadow(19);
    box(ink,-17,-20,34,20);box(ink,-8,-25,14,6);
    box('#8585a5',-6,-24,11,5);box(ice,-5,-24,8,1);
    box(ink,-13,-22,5,3);box('#f5bd81',-12,-22,3,1);
    box('#3a3658',-16,-18,31,16);box('#938da4',-16,-19,31,5);box('#f5d7c9',-15,-19,25,1);
    box('#292139',10,-16,5,14);box('#584668',11,-15,3,10);
    box('#ed4967',-14,-12,3,2);box(ice,8,-18,5,2);
    glass(-2,-10,10);
    line(ink,2,16,-15,22,-5);line(ink,2,22,-5,21,6);line(ink,2,21,6,16,8);line(ink,2,16,8,14,-1);
  });
  make('binoculars',()=>{
    // Leather strap looped over the hanging rail.
    line(ink,3,-10,-18,0,-67);line(ink,3,0,-67,10,-18);
    line('#a87855',1,-10,-18,0,-67);line('#d69e76',1,0,-67,10,-18);
    box(ink,-10,-17,21,11);box('#59647c',-10,-15,21,4);disc(ink,0,-13,3);disc(steel,0,-13,1);
    for(const d of [-1,1]){
      const x=d*8;
      box(ink,x-5,-25,11,8);box('#8b90ad',x-3,-24,7,2);
      box(ink,x-6,-20,13,14);box('#314161',x-5,-19,11,12);box('#7085a0',x-4,-18,3,8);
      line(ink,4,x,-16,d*10,-7);glass(d*10,-7,8);
    }
  });
  make('handle',()=>{
    shadow(18);
    // Brass hotel lock, card reader, lever and a swinging room-number tag.
    box(ink,-13,-50,19,50);box('#865235',-12,-49,17,47);
    box('#edac64',-11,-48,13,45);box('#ffe9ab',-11,-48,2,43);
    box('#453347',-9,-45,10,13);box(ink,-8,-43,8,2);box('#93ffca',-6,-36,4,1);
    disc('#8d492d',-4,-22,7);disc('#ffe29f',-4,-23,6);disc('#aa5c37',-4,-22,4);
    box(ink,-5,-26,28,7);box('#d28a49',-4,-25,26,5);box('#fff0af',-3,-25,24,2);
    box('#754332',-5,-10,3,4);
    disc('#6d183c',13,-21,5);disc('#ff7772',13,-21,4);disc('#c68b4c',13,-21,2);
    box(ink,7,-18,13,17);box('#ad264c',8,-18,11,16);box('#f64f63',8,-18,2,14);
    g.font='bold 6px monospace';g.fillStyle='#fff0bd';g.fillText('407',8,-8);
  });
  make('rosin',()=>{
    shadow(20);
    // Amber rectangular cake in a wooden channel on two music books.
    box(ink,-19,-13,38,13);box('#345b7a',-18,-5,36,4);box('#bca891',-15,-5,32,2);
    box('#8b3850',-17,-12,35,6);box('#ffe1a6',-16,-11,28,3);
    box(ink,-14,-28,28,16);box('#9e4927',-13,-27,26,13);
    box('#ff9321',-11,-27,22,10);box('#eb6823',-10,-21,21,4);
    box('#ffdf66',-11,-27,20,3);box('#fff5bb',-10,-26,8,1);
    line('#ffcb40',2,-8,-21,-4,-25);box('#ffef9a',6,-25,2,2);
    box('#82402a',-15,-18,30,5);box('#efa35e',-15,-18,30,2);
    for(const x of [-15,12]){box('#bf6e40',x,-25,3,11);box('#ffe1a1',x,-25,2,2)}
  });
  make('pen',()=>{
    shadow(20);
    line(ink,5,-17,-3,15,-12);line('#397bd7',3,-16,-3,15,-12);
    line('#99e1ff',1,-16,-4,14,-12);line('#212b68',2,6,-9,17,-12);
    line('#fac075',2,-19,-2,-15,-3);line('#ffe2ad',1,6,-12,15,-14);
    line('#ece5d3',2,4,-8,3,-11);box(ink,-21,-2,2,1);
  });
  make('stand',()=>{
    shadow(26);
    const rod=(x,y,u,v)=>{
      line(ink,4,x,y,u,v);line('#1761bc',3,x,y,u,v);line('#6ddaff',1,x-1,y,u-1,v);
    };
    rod(0,-62,0,-6);rod(0,-21,-22,-2);rod(0,-21,23,-2);
    for(const x of [-22,0,23])box(ink,x-2,x?-3:-1,6,3);
    for(const y of [-24,-44,-58]){box(ink,-3,y,7,5);box('#467ace',-2,y,4,2);box('#90ecff',-1,y,2,1)}
    box(ink,-27,-86,54,34);box('#224582',-26,-85,52,31);box('#236fc0',-25,-85,49,27);
    box('#8ae2ff',-25,-85,49,1);box('#2e8bde',-24,-83,47,4);
    for(let j=-19;j<=19;j+=9)for(const y of [-75,-65]){
      box('#143467',j,y,5,6);box('#5baeed',j,y+6,5,1);
    }
    box(ink,-29,-56,58,5);box('#5db6ed',-28,-55,56,2);box('#cefcff',-24,-55,19,1);
  });
  const fabrics=[
    ['#611d55','#ad305c','#e65c7d','#ff9391'],
    ['#242153','#423780','#655ab0','#9c95dc'],
    ['#14304f','#23517c','#397da4','#71c7cf'],
    ['#47224e','#854d72','#bc7387','#edb496'],
    ['#422646','#75446b','#ab779f','#cf9fba'],
    ['#302056','#4f2877','#813e99','#c86bbe']
  ];
  for(let j=0;j<6;j++)make('heap'+j,()=>{
    shadow(43);
    for(let k=0;k<14;k++){
      const col=fabrics[(k*5+j+Math.floor(k/3))%6];
      const y=-Math.floor(k/4)*7-5,x=Math.round((k%4-1.5)*(18-Math.floor(k/4)*2)+(k>=12?13:0)+4*Math.sin(k*9+j));
      const r=8+((j+k*3)%5);
      disc(ink,x,y,r+1);disc(col[0],x,y,r);
      disc(col[1],x-1,y-2,r-2);disc(col[2],x-2,y-4,r-4);
      line(col[3],2,x-5,y-r+3,x,y-r+1);
      line(col[0],2,x+1,y+1,x+4,y-3);
      line(col[1],3,x+3,y-5,x+8,y-2);
    }
    // A striped sleeve spilling down the front.
    const c=fabrics[(j+2)%6];
    for(let y=-30;y<=-1;y++){
      const x=Math.round(7*Math.sin((y+23)*.16))-6;
      box(ink,x-1,y,16,1);box(c[1],x,y,13,1);box(c[2],x+1,y,7,1);
      if(y%7===0||y%7===-1)box(c[3],x,y,12,1);
    }
    box(ink,-10,-1,15,2);
    g.clearRect(-50,1,100,16);
  });
  make('basket',()=>{
    shadow(31);
    for(let j=0;j<5;j++){
      const x=j*10-21,y=-33-j%3*5;
      disc(ink,x,y,10);disc(fabrics[j][1],x,y,8);
      line(fabrics[j][3],2,x-4,y-5,x+1,y-7);
    }
    for(let y=-33;y<0;y++){
      const r=24-Math.floor(y/5);
      box(ink,-r,y,2*r,1);if(y<-2)box('#588690',-r+2,y,2*r-4,1);
    }
    for(let x=-20;x<21;x+=7)for(const y of [-23,-13]){
      box('#273353',x-2,y,4,6);box('#95c1bd',x-2,y+6,4,1);
    }
    box(ink,-33,-35,66,8);box('#91c9c5',-31,-33,62,4);box('#d3f5e4',-30,-33,35,1);
    box('#3a2255',9,-38,14,21);box('#935372',10,-37,11,18);
    for(let y=-30;y<=-21;y+=5)box('#fbc496',10,y,11,2);
  });
  return sheet;
}
export function dress(ctx,camera){
  sprites??=build();
  ctx.save();ctx.imageSmoothingEnabled=false;
  function prop(name,x,y,s=3){
    const cx=Math.round(x-camera);
    if(cx<-155||cx>1827)return;
    ctx.drawImage(sprites[name],cx-50*s,y-106*s,100*s,110*s);
  }
  prop('binoculars',974,522);
  prop('camera',1040,661);
  prop('pen',1175,761);
  prop('heap0',1272,742,2);
  prop('handle',1541,748);
  // Each 720px section has its own dressing. Mask duplicate mirrored snack boxes.
  const loop=['rosin','stand','handle','camera','pen','binoculars'];
  for(let i=Math.max(0,Math.floor((camera-1840)/720));i<Math.ceil(camera/720)+1;i++){
    const edge=1672+i*720;
    const x=n=>edge+(i%2?n:720-n);
    const n=i%6;
    prop('heap'+n,x(468),744,4);
    prop(i%2?'heap'+((n+3)%6):'basket',x(535),746,i%2?2:3);
    const place=(name,pos,base)=>prop(name,pos,name==='binoculars'?522:base);
    place(loop[n],x(610),746);
    place(loop[(n+1)%6],x(300),745);
    place(loop[(n+4)%6],x(94),661);
    if(i%2)prop('heap'+((n+2)%6),x(206),744,2);
  }
  ctx.restore();
}