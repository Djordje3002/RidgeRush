import * as T from '../vendor/three.module.js';

const {PI,cos,sin,abs,sqrt,max,min}=Math;
const mix=T.MathUtils.lerp;
function texture(w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function type(c,t,x,y,h,color,width){
  c.fillStyle=color;c.textAlign='center';c.font='italic 1000 '+h+'px Arial, sans-serif';
  c.fillText(t,x,y,width);
}
function poly(c,color,...xy){
  c.fillStyle=color;c.beginPath();for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.fill();
}
function spray(c,w,h,n){
  let seed=523;
  const rand=()=>((seed=48271*seed%2147483647)/2147483647);
  for(let i=0;i<n;i++){
    const x=rand()*w,y=h*(1-rand()**2*(.35+abs(x/w-.5)*1.65)),r=.5+rand()**4*8;
    c.fillStyle=i%3?'#53301ebe':'#94664490';
    c.beginPath();c.ellipse(x,y,r,r*(1+rand()),-.55+x/w,0,2*PI);c.fill();
  }
}
export function createCar(ghost=false,team=null){
const number=team?.num||'27', cream=team?.paint||'#fff6e1', fire=team?.accent||'#fc3c16', black='#16191d',gold='#ffb814';
function tailArt(c,w,h){
  c.fillStyle=cream;c.fillRect(0,0,w,h);
  for(const side of [-1,1]){
    c.save();c.translate(w/2,0);c.scale(side,1);
    poly(c,fire,188,0,540,0,540,470,222,470,330,321);
    poly(c,black,373,0,540,0,540,310,415,455,340,455,469,288);
    poly(c,cream,403,0,438,0,518,152,510,190);
    poly(c,gold,317,240,334,246,370,321,290,436,272,436,352,320);
    c.restore();
  }
  // Rally badge, centre stripe and lower bumper.
  poly(c,black,0,20,1024,20,1024,169,824,166,735,144,289,144,200,166,0,169);
  type(c,team?team.name.toUpperCase():'R U S H',512,116,78,'white',300);
  poly(c,fire,348,61,364,61,340,115,324,115);
  poly(c,fire,327,61,338,61,314,115,303,115);
  type(c,'M O T O R S P O R T',512,193,32,black,294);
  poly(c,black,0,364,138,375,240,398,784,398,886,375,1024,364,1024,450,0,450);
  spray(c,w,h,1450);
}
function sideArt(c,w,h){
  c.fillStyle=cream;c.fillRect(0,0,w,h);
  poly(c,fire,0,0,350,0,870,400,0,400);
  poly(c,black,0,18,515,400,0,400);
  poly(c,black,1120,400,1680,0,2048,0,2048,400);
  poly(c,fire,1250,400,1790,0,1950,0,1500,400);
  poly(c,gold,530,0,1060,400,985,400,466,0);
  c.fillStyle=black;c.fillRect(998,20,264,240);
  type(c,number,1124,227,220,'white',241);
  type(c,team?team.name.toUpperCase():'RUSH',770,207,139,team?'white':black,391);
  type(c,'A L P I N E   R A L L Y',777,250,37,black,367);
  spray(c,w,h,2400);
}
function hatch(c,w,h){
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#161e24');g.addColorStop(.34,'#3e4c55');g.addColorStop(1,'#0c141b');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(const s of [-1,1]){
    c.save();c.translate(w/2,0);c.scale(s,1);
    c.fillStyle='#10161c';c.beginPath();c.roundRect(130,120,230,270,65);c.fill();
    c.fillStyle='#3b4042';c.fillRect(179,190,50,32);c.fillRect(258,190,50,32);
    poly(c,'#81858172',65,370,395,5,439,5,109,370);
    poly(c,'#111a21',438,0,525,0,525,370,488,370);
    c.restore();
  }
  for(let j=18;j<h;j+=26){c.fillStyle='#feaa7b31';c.fillRect(0,j,w,1.4);}
  type(c,number,138,164,125,team?fire:'#ff7819',156);
  type(c,'R I D G E   /   W O R K S',512,83,38,'white',474);
  spray(c,w,h,390);
}
function registration(c,w,h){
  c.fillStyle='#ffce50';c.fillRect(0,0,w,h);
  c.fillStyle='#25355d';c.fillRect(0,0,47,h);type(c,'RR',24,105,27,cream,39);
  type(c,number+'  RSH',275,101,112,'#100f0e',410);
  for(const x of [103,415]){c.fillStyle='#514735';c.fillRect(x,9,9,9);}
}


  const root=new T.Group(),body=new T.Group();
  root.add(body);
  const shell=new T.MeshBasicMaterial({color:0x66ecff,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
  const darkGhost=shell.clone();darkGhost.color.setHex(0x188ba5);
  function finish(hex,metal=.2,rough=.38,options={}){
    return new T.MeshStandardMaterial({color:hex,metalness:metal,roughness:rough,side:T.DoubleSide,vertexColors:true,...options});
  }
  function mapped(w,h,draw,metal=.16,rough=.36){
    if(team)return finish(0xffffff,metal,rough,{map:texture(w/2,h/2,c=>{c.scale(.5,.5);draw(c,w,h)})});
    return ghost?shell:finish(0xffffff,metal,rough,{map:texture(w,h,draw)});
  }
  const paint=finish(team?.paint||0xfff4dd,.25,.24),red=finish(team?.accent||0xff3512),trim=finish(0x14171b,.25,.42);
  const alloy=finish(0xa7a9a6,.62,.26),rubber=finish(0x111011,.04,.92),carbon=finish(0x34363c,.45,.33);
  const glass=finish(0x152433,.36,.135),rearPane=mapped(1024,362,hatch,.36,.175);
  const tail=mapped(1024,448,tailArt),flank=mapped(2048,400,sideArt);
  const bright=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false});
  const leds=bright(0xff2810),stop=bright(0x861414),marker=bright(0xffc9a8);
  const batches=new Map();
  // Parameterised surfaces share one draw call for each finish.
  function skin(mat,n,m,fn){
    if(ghost){
      mat=[trim,carbon,rubber,glass,rearPane].includes(mat)?darkGhost:shell;
      n=min(n,14);
    }
    if(team)n=min(n,20);
    if(!batches.has(mat))batches.set(mat,{p:[],indices:[],uv:[],color:[]});
    const {p,indices,uv,color}=batches.get(mat),offset=p.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,[x,y,z,b=1,tx=u,ty=v]=fn(u,v,i,j);
      p.push(x,y,z);uv.push(tx,ty);color.push(b,b,b);
      if(i<n&&j<m){
        const k=offset+j*(n+1)+i;
        indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
      }
    }
  }
  function box(mat,x,y,z,w,h,d){
    for(const s of [-1,1]){
      skin(mat,1,1,(u,v)=>[x+w*(u-.5),y+h*(v-.5),z+d*s*.5]);
      skin(mat,1,1,(u,v)=>[x+w*(u-.5),y+h*s*.5,z+d*(v-.5)]);
      skin(mat,1,1,(u,v)=>[x+w*s*.5,y+h*(v-.5),z+d*(u-.5)]);
    }
  }
  function bead(mat,points,r){
    const path=new T.CatmullRomCurve3(points.map(x=>new T.Vector3(...x))),n=points.length*2;
    const frames=path.computeFrenetFrames(n,false),ps=path.getSpacedPoints(n);
    skin(mat,6,n,(u,v,i,j)=>ps[j].clone().addScaledVector(frames.normals[j],r*sin(u*2*PI))
      .addScaledVector(frames.binormals[j],r*cos(u*2*PI)).toArray());
  }
  function oval(mat,x,y,z,w,h,d){
    skin(mat,16,8,(u,v)=>[x+w*cos(2*PI*u)*sin(PI*v),y+h*cos(PI*v),z+d*sin(2*PI*u)*sin(PI*v)]);
  }
  // Rear valance, moulded bumper, swage below the hatch and glass sill.
  const ribs=[
    [.191,.932,2.009,.28],[.237,.953,2.056,.4],[.29,.981,2.106,.57],
    [.357,.994,2.144,.72],[.493,.997,2.153,.85],[.556,.999,2.149,.97],
    [.577,1,2.129,1],[.589,.998,2.087,.65],[.601,.997,2.078,.53],
    [.616,.995,2.085,.88],[.72,.981,2.086,.97],[.769,.977,2.098,.91],
    [.795,.975,2.114,.9],[.922,.961,2.11,.99],[.953,.947,2.091,1],
    [.981,.929,2.045,1],[1.002,.916,1.967,.95],[1.01,.905,1.846,.8]
  ];
  function rear(q,j,d=0){
    const [y,w,z,l]=ribs[j];
    return [q*w,y+.021*q**4,z-.071*q**2-.152*q**12+d,l,(q+1)/2,(y-.191)/.819];
  }
  skin(tail,56,ribs.length-1,(u,v,i,j)=>rear(2*u-1,j));
  let mud;
  if(!ghost){
    mud=new T.MeshBasicMaterial({map:texture(768,320,(c,w,h)=>spray(c,w,h,6700)),transparent:true,
      opacity:0,depthWrite:false,side:T.DoubleSide});
    skin(mud,40,ribs.length-1,(u,v,i,j)=>rear(2*u-1,j,.003));
  }
  const arch=z=>max(0,.346+sqrt(max(0,.434**2-(abs(z)-1.317)**2))-.191)
    *T.MathUtils.smoothstep(.482-abs(abs(z)-1.317),0,.05);
  const width=z=>.921+.094*Math.exp(-(((abs(z)-1.31)/.54)**4))-.06*max(0,-z-1.6)**2;
  for(const s of [-1,1]){
    skin(flank,82,ribs.length-1,(u,v,i,j)=>{
      const [x,y,z,l]=rear(s,j),f=(y-.212)/.819;
      const pos=mix(z,-1.91,u),h=arch(pos);
      return [s*(width(pos)-.089*f**6+(.998-abs(x))*(-.09))*(min(1,u*14))+x*max(0,1-u*14),
        y+h*(1-f)-.188*f**3*u**3,pos,l,s<0?1-u:u,f];
    });
    box(trim,s*.918,.2,0,.112,.111,1.76);
    box(red,s*.97,.229,0,.032,.033,1.72);
    for(const a of [-1,1]){
      const hub=a*1.317;
      skin(trim,34,3,(u,v)=>{
        const z=hub+(.429+.052*v)*cos(u*PI);
        return [s*(width(z)+.014-.022*v),.338+(.435+.049*v)*sin(u*PI),z];
      });
      skin(rubber,28,1,(u,v)=>[s*(1.022-v*.4),.34+.424*sin(PI*u),hub+.44*cos(PI*u)]);
      box(rubber,s*.861,.273,hub+.428,.325,.402,.035);
      if(!ghost){
        box(red,s*.867,.123,hub+.452,.308,.123,.018);
        for(let i=-1;i<=1;i++)oval(alloy,s*.866+i*.104,.191,hub+.464,.009,.009,.006);
      }
    }
  }
  box(trim,0,.25,0,1.5,.22,3.932);
  // Upper greenhouse and roof. Four separate panes inset within the painted frame.
  function roof(q,t,d=0){
    return [q*mix(.858,.762,t),1.485+.054*(1-q**4)+.031*sin(PI*t)+d,mix(-.435,1.363,t)-.088*q*q*(2*t-1)];
  }
  skin(paint,32,10,(u,v)=>roof(2*u-1,v));
  skin(red,8,10,(u,v)=>roof(-.7+.26*u,v,.003));
  skin(trim,4,10,(u,v)=>roof(-.41+.044*u,v,.003));
  function screen(q,t,d=0){
    const [x,y,z]=roof(q,1);
    return [mix(q*.9,x,t),mix(1.009+.021*q**4,y,t)+d,mix(1.863-.173*q**4,z,t)+.046*sin(PI*t)+d];
  }
  skin(paint,36,12,(u,v)=>screen(2*u-1,v));
  for(const [mat,b,d] of [[trim,.032,.006],[rearPane,0,.011]]){
    skin(mat,36,12,(u,v)=>{
      const r=u*2-1;
      return screen(r*(.872+b-.032*(v*2-1)**8),mix(.041-b,.949+b,v)+.043*r**8*(1-2*v),d);
    });
  }
  skin(paint,38,5,(u,v)=>{
    const q=u*2-1,a=rear(q,ribs.length-1),b=screen(q,0);
    return [a[0],mix(a[1],b[1],v)-.009*sin(PI*v),mix(a[2],b[2],v)];
  });
  const windshield=(q,t,d=0)=>{
    const [x,y,z]=roof(q,0);
    return [mix(.893*q,x,t),mix(.925+.024*q*q,y,t)+d,mix(-1.224+.129*q*q,z,t)-d];
  };
  skin(paint,22,6,(u,v)=>windshield(u*2-1,v));
  skin(glass,22,6,(u,v)=>windshield((u*2-1)*.919,.034+.91*v,.005));
  // Seal the bonnet and shoulder line to the curved waist, including the
  // exposed wedge behind each front arch.
  skin(paint,32,62,(u,v)=>{
    const q=u*2-1,z=mix(rear(1,17)[2],-1.91,v);
    const w=mix(.905,width(z)-.089-.093*.09,min(1,v*14));
    return [q*w,1.031-.188*v**3+.011*(1-q*q)-.095*(1-q*q)*sin(v*PI),z];
  });
  for(const s of [-1,1]){
    function side(u,v,d=0){
      const a=windshield(s,v),b=screen(s,v);
      return [mix(a[0],b[0],u)+s*(d+.035*sin(v*PI)),mix(a[1],b[1],u)+.031*sin(u*PI)*v,mix(a[2],b[2],u)];
    }
    skin(paint,18,8,(u,v)=>side(u,v));
    skin(paint,40,1,(u,v)=>{
      const [x,y,z]=side(u,0),t=max(0,(1.623-z)/3.533);
      const w=mix(.905,width(z)-.089-.093*.09,min(1,t*14));
      return [mix(x,s*w,v),mix(y,1.031-.188*t**3,v),min(z,1.69-.067*v*u**16)];
    });
    for(const [a,b] of [[.044,.531],[.555,.909]]){
      skin(trim,12,8,(u,v)=>side(mix(a-.021,b+.021,u),.039+.92*v,.006));
      skin(glass,12,8,(u,v)=>side(mix(a,b,u),.085+.823*v,.011));
    }
    if(!ghost){
      bead(trim,[[s*.869,1,-.815],[s*.976,1.074,-.785],[s*1.076,1.098,-.77]],.023);
      oval(red,s*1.081,1.13,-.771,.133,.067,.106);
      oval(trim,s*1.08,1.118,-.72,.132,.061,.079);
      oval(alloy,s*1.08,1.122,-.696,.111,.054,.062);
    }
  }
  // Competition scoop with central intake and flexible roof aerial.
  skin(paint,28,9,(u,v)=>{
    const q=u*2-1;
    return [q*.234,1.529+.128*(1-q**4)*(1-v*v),-.293+.658*v];
  });
  box(trim,0,1.596,-.29,.397,.077,.012);
  bead(carbon,[[.08,1.54,1.01],[.08,1.745,1.095],[.08,1.98,1.225]],.004);
  oval(trim,.08,1.55,1.02,.032,.031,.071);
  // Full-width dual-plane carbon wing with swept tips and tall end fences.
  for(const s of [-1,1]){
    for(const z of [1.39,1.59]){
      skin(carbon,1,1,(u,v)=>[s*(.552+.053*v),1.484+.169*v,z-.143+.187*u+.197*v]);
    }
    skin(trim,1,1,(u,v)=>[s*.954,1.499+.243*v+.033*u,1.458+.551*u-.084*v]);
    skin(red,1,1,(u,v)=>[s*(.919+.04*u),1.52+.206*v,1.994-.063*v]);
    box(trim,s*.599,1.548,1.622,.05,.043,.319);
  }
  for(const [h,z,b] of [[1.629,1.712,.231],[1.686,1.914,.083]]){
    skin(trim,30,14,(u,v)=>{
      const q=u*2-1,t=2*PI*v;
      return [q*.954,h+.025*sin(t)+.034*cos(t)-.035*q**6,z+b*cos(t)-.046*q**2];
    });
    if(!ghost)bead(carbon,[-1,-.8,0,.8,1].map(q=>[.948*q,h+.051-.035*q**6,z+.67*b-.046*q**2]),.006);
  }
  box(stop,0,1.526,1.495,.445,.022,.039);
  // Fascia, light pods and twin louvred intakes.
  box(trim,0,.482,-1.938,1.843,.505,.12);
  box(red,0,.27,-1.999,1.875,.098,.074);
  box(paint,0,.747,-1.946,1.831,.161,.116);
  if(!ghost){
    for(const s of [-1,1]){
      box(trim,s*.63,.702,-2.012,.466,.154,.039);
      for(let i=0;i<2;i++)oval(marker,s*(.55+.178*i),.705,-2.038,.078,.068,.026);
    }
    for(let i=-4;i<=4;i++)box(carbon,0,.461+.033*i,-2.005,1.833,.011,.013);
    // Sculpted LED clusters with individual reflectors and return strips.
    const lens=finish(0x640818,.28,.183);
    for(const s of [-1,1]){
      const lamp=(a,b,d,h,l,r=0)=>{
        skin(a,26,3,(u,v)=>{
          const q=s*(b+d*u+.025*(v-.5)),k=1-.54*(2*u-1)**14;
          return [.972*q,h+l*(v-.5)*k+.05*u+.018*q**4,2.141-.071*q**2-.152*q**12+r];
        });
      };
      lamp(trim,.427,.563,.822,.178);
      lamp(lens,.447,.533,.821,.151,.006);
      lamp(leds,.464,.497,.869,.026,.011);
      lamp(stop,.48,.477,.8,.05,.01);
      lamp(marker,.489,.174,.824,.011,.012);
      for(let i=0;i<5;i++)lamp(leds,.674+i*.054,.031,.824+i*.002,.042,.013);
      for(let i=0;i<4;i++){
        const y=.349+i*.036;
        bead(trim,[[s*.704,y,2.122],[s*.817,y+.023,2.085],[s*.96,y+.058,1.988]],.013);
      }
      bead(trim,[[s*.388,.599,2.078],[s*.644,.605,2.05],[s*.677,.774,2.062]],.004);
      box(stop,s*.49,.319,2.129,.149,.027,.022);
    }
    box(trim,0,.49,2.156,.535,.147,.018);
    skin(mapped(512,128,registration),1,1,(u,v)=>[(u-.5)*.508,.429+.123*v,2.167]);
    for(const x of [-.187,.187])box(carbon,x,.56,2.166,.064,.014,.025);
    bead(trim,[[-.231,1.075,1.846],[.061,1.09,1.844],[.307,1.115,1.817]],.01);
    oval(trim,-.24,1.074,1.849,.029,.021,.021);
    // Competition diffuser, single rolled exhaust outlet and red tow eye.
    box(trim,0,.23,2.031,1.418,.117,.163);
    for(let i=-3;i<=3;i++)box(carbon,i*.128,.201,2.06,.015,.114,.178);
    const levels=[[.083,2.085,.38],[.091,2.193,.7],[.09,2.215,1],[.08,2.216,.91],[.077,2.203,.17],[.072,2.166,.05],[0,2.16,0]];
    skin(alloy,40,levels.length-1,(u,v,i,j)=>{
      const [r,z,l]=levels[j];return [.589+r*cos(2*PI*u),.226+r*sin(2*PI*u),z,l];
    });
    skin(red,24,8,(u,v)=>{
      const r=.048+.013*cos(2*PI*v);return [-.581+r*cos(2*PI*u),.216+r*sin(2*PI*u),2.153+.013*sin(2*PI*v)];
    });
  }
  function flush(group){
    for(const [mat,data] of batches){
      const g=new T.BufferGeometry();g.setIndex(data.indices);
      for(const [key,array,n] of [['position',data.p,3],['color',data.color,3],['uv',data.uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(array,n));
      g.computeVertexNormals();group.add(new T.Mesh(g,mat));
    }
    batches.clear();
  }
  flush(body);
  // Wheel meshes are shared across corners. Spokes rotate independently of steering.
  const wheel=new T.Group(),wheels=[];
  const tyre=[[.001,.13],[.265,.131],[.307,.126],[.34,.11],[.347,.095],[.347,-.095],[.34,-.11],[.307,-.126],[.265,-.131],[.001,-.13]];
  skin(rubber,36,tyre.length-1,(u,v,i,j)=>{
    const [r,x]=tyre[j];return [x,r*sin(PI*2*u),r*cos(PI*2*u)];
  });
  if(!ghost){
    for(let i=0;!team&&i<38;i++){
      for(const s of [-1,1]){
        skin(rubber,3,1,(u,v)=>{
          const t=(i+u*.55+.26*v)*2*PI/38;return [s*(.007+.104*v),.35*cos(t),.35*sin(t),.78+.28*u];
        });
      }
    }
    for(const s of [-1,1]){
      skin(alloy,36,8,(u,v)=>{
        const t=2*PI*v,r=.23+.013*cos(t);
        return [s*(.134+.014*sin(t)),r*sin(2*PI*u),r*cos(2*PI*u)];
      });
      for(let i=0;i<12;i++){
        skin(paint,1,1,(u,v)=>{
          const t=(i+.33*u+.14*v)*PI/6,r=.052+.183*v;
          return [s*(.16-.022*v),r*sin(t),r*cos(t)];
        });
      }
      oval(carbon,s*.14,0,0,.029,.079,.079);
      for(let i=0;i<5;i++) {
        const a=i*2*PI/5;
        skin(alloy,6,3,(u,v)=>[s*.166+.008*cos(PI*v),.048*cos(a)+.009*sin(2*PI*u)*sin(PI*v),
          .048*sin(a)+.009*cos(2*PI*u)*sin(PI*v)]);
      }
    }
  }
  flush(wheel);
  for(const s of [-1,1])for(const a of [-1,1]){
    const w=wheel.clone();w.position.set(.863*s,.348,1.317*a);
    w.rotation.order='YXZ';root.add(w);wheels.push(w);
  }
  let shadow;
  if(!ghost){
    const map=texture(128,256,(c,w,h)=>{
      c.fillStyle='black';c.filter='blur(6px)';c.fillRect(15,22,w-30,h-44);
    });
    shadow=new T.Mesh(new T.PlaneGeometry(2.72,4.99),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    shadow.rotation.x=-PI/2;shadow.position.y=.035;root.add(shadow);
  }
  let roll=0,pitch=0,bounce=0,phase=0;
  function update(state,dt){
    const {speed=0,steer=0,brake=0,compression=0,air=0,slip=0,throttle=0}=state;
    const grip=min(1,speed/14),smooth=1-Math.exp(-dt*14);
    phase+=dt*(10+speed*1.9);
    roll=mix(roll,((state.lateral??steer)*.09+slip*.05)*grip,smooth);
    pitch=mix(pitch,(state.load??(throttle*.6-brake))*.048*grip,smooth);
    bounce=mix(bounce,-.08*compression+.026*min(1,air*6),1-Math.exp(-dt*26));
    body.position.y=bounce+.009*sin(phase)*grip;
    body.rotation.z=roll+.0035*cos(phase*1.37)*grip;
    body.rotation.x=pitch+.004*sin(phase*.65)*grip;
    for(const w of wheels){
      w.rotation.x-=dt*speed/.348;
      w.rotation.y=w.position.z<0?-steer*.424:0;
      w.position.y=.348-min(.054,air*.39)+.009*grip*sin(phase+w.position.x+2*w.position.z);
    }
    if(!ghost){
      stop.color.setHex(brake>.05||state.hand?0xff5124:0x961423);
      leds.color.setHex(brake>.05||state.hand?0xffaf74:0xff351c);
      mud.opacity=Math.min(.94,state.mud||0);
      shadow.position.y=.035-air;shadow.material.opacity=.82/(1+air*1.8);
    }
  }
  return {root,update};
}
