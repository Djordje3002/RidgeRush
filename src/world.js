import * as T from '../vendor/three.module.js';
import {sample,LENGTH,WIDTH,expert} from './stage.js?v=4';

const {sin,cos,min,max,abs}=Math;
const {smoothstep,lerp,clamp}=T.MathUtils;
const edge=WIDTH*.5;
const stride=2, block=120;
const offsets=[edge+.5,6,6.6,7.4,8.4,9.6,11,13,15.5,18,21,25,30,37,46,57,73,90,111];

// The road's baked-in dapple and the planting pass share this canopy mask.
export function forest(s){
  const grove=.46-.35*cos(s*.020)+.24*sin(s*.037)-.14*sin(s*.074);
  const p=sample(s);
  const cover=max(smoothstep(grove,.14,.84),smoothstep(abs(p.curve),.009,.025));
  // Break through the tree line on the high switchbacks.
  return expert?cover*(1-.72*smoothstep(p.y,44,77)):cover;
}

function backdrop(scene,texture){
  texture.mapping=T.EquirectangularReflectionMapping;
  scene.environment=texture;
  scene.environmentIntensity=1.06;
  scene.fog=new T.FogExp2(expert?0xb6c8d7:0xcbd0cb,.0051);
  const sun=new T.DirectionalLight(expert?0xffebce:0xffdbab,2.58);
  sun.position.set(-31,27,-91);
  scene.add(sun,expert?new T.HemisphereLight(0xbadfff,0x918e94,1.94):
    new T.HemisphereLight(0xe1f0ff,0xb5937b,1.77));
  const sky=new T.Mesh(new T.SphereGeometry(2350,48,28),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, defines:expert?{RIDGE:1}:{}, uniforms:{panorama:{value:texture}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D panorama;
      void main(){
        vec3 d=normalize(ray);
        float az=atan(d.x,-d.z)*.318309886;
        float h=asin(d.y);
        // Match the horizon around the full azimuth. A cool second
        // exposure of the ridge keeps the far side in blue shade.
        float x=mod(.37+az,2.);
        float u=1.-abs(x-1.);
        float v=clamp(.493+h*.963,.005,.994);
        vec3 c=texture2D(panorama,vec2(u,v)).rgb;
        float reverse=smoothstep(1.,1.16,x)*(1.-smoothstep(1.87,2.,x));
        c=mix(c,vec3(.68,.87,1.)*dot(c,vec3(.36,.49,.15))*.76,reverse*.85);
        float a=distance(d,normalize(vec3(-.31,.27,-.91)));
        vec3 glow=vec3(1.,.60,.22)*(.23*exp(-5.5*a)+.95*exp(-35.*a));
        c=mix(c,vec3(.26,.39,.58),smoothstep(.48,.76,h));
        #ifdef RIDGE
          c*=vec3(.72,.94,1.24);
          c=mix(c,vec3(.46,.60,.76),.23*exp(-6.*abs(h)));
          glow*=vec3(.92,1.1,1.7);
        #endif
        gl_FragColor=vec4(c*1.16+glow,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=40;
  scene.add(sky);
  return {sky,sun};
}

function foliage(map,time){
  const m=new T.MeshBasicMaterial({map,alphaTest:.32});
  m.onBeforeCompile=shader=>{
    shader.uniforms.wind=time;
    shader.vertexShader='uniform float wind; varying float dist;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        if(instanceMatrix[2].z < .9) vMapUv.x=1.-vMapUv.x;
        if(instanceMatrix[1].y < 4.0) vMapUv.y=.32+.68*vMapUv.y;`)
      .replace('#include <color_vertex>',`#include <color_vertex>
        vColor.rgb*=mix(vec3(.23,.27,.32),vec3(1.6,1.37,1.1),uv.y);`)
      .replace('#include <project_vertex>',`
        vec3 center=instanceMatrix[3].xyz;
        vec3 eye=cameraPosition-center;
        dist=length(eye);
        float sway=.0055*sin(wind*1.14+center.z+.11*center.x)*uv.y*uv.y;
        vec3 pt=center+normalize(vec3(eye.z,0.,-eye.x))*(position.x+sway)*instanceMatrix[0].x;
        pt.y+=position.y*instanceMatrix[1].y;
        vec4 mvPosition=modelViewMatrix*vec4(pt,1.);
        gl_Position=projectionMatrix*mvPosition;`);
    shader.fragmentShader='varying float dist;\n'+shader.fragmentShader
      .replace('#include <alphatest_fragment>',`
        // Warm stands of deciduous trees alternate with deep evergreen.
        if(vColor.b < .016 && vColor.r > vColor.b*8.){
          float lum=dot(diffuseColor.rgb,vec3(.38,.73,.0));
          diffuseColor.rgb=mix(diffuseColor.rgb,lum*vec3(1.95,1.01,.092),.85);
        }
        if(diffuseColor.a < mix(alphaTest,.115,smoothstep(18.,120.,dist))) discard;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.027,.061,.063),.36*smoothstep(43.,175.,dist));`);
  };
  return m;
}

// Limit a cut to the normal bisector between it and the next strip of
// road. This prevents high rock faces from crossing adjacent switchbacks.
function boundary(p,nx,nz,spine){
  let limit=111;
  for(const q of spine){
    const x=q.x-p.x,z=q.z-p.z;
    if(abs(x)>222||abs(z)>222)continue;
    const d2=x*x+z*z, dot=x*nx+z*nz;
    if(dot>0 && d2>36)limit=min(limit,d2/(2*dot));
  }
  return max(13,limit);
}

function crossSection(s,side,spine){
  const p=sample(s),nx=side*cos(p.yaw),nz=-side*sin(p.yaw);
  const width=boundary(p,nx,nz,spine);
  const base=sample(s,side*6).y;
  const shade=forest(s);
  const exposed=.5+.5*sin(s*.008+1.4);
  const wall=smoothstep(side*(.62*cos(p.yaw)+.42*sin(s*.015)+.41*sin(s*.022)),-.34,.48);
  const outcrop=wall*(.64+.32*cos(s*.024)+.2*sin(.071*s));
  const row=[];
  let v=0,prev;
  for(const distance of offsets){
    // Compress the outer rows uniformly on tight turns.
    const d=distance<11 ? distance : 11+(distance-11)*(width-11)/100;
    const noise=.26*sin(s*1.4+d)+.61*cos(s*.42+d*.86)+1.4*sin(s*.15-d*.28)+2.9*sin(s*.066+d*.21);
    const cut=smoothstep(d,6,14);
    const summit=min(1.47*max(0,d-7-2.5*sin(.038*s)),34+9*sin(.031*s)+12*cos(.012*s));
    const hollow=-min(48,(d-6)*(.33+.52*exposed));
    const profile=lerp(hollow,3+.4*(d-10),shade*.68);
    const mound=lerp(profile,summit,outcrop);
    const y=base-.07-.09*max(0,6-d)+cut*(mound+noise*(.32+outcrop))+.18*sin(2.8*s+d)*smoothstep(d,6,7);
    const slope=prev?abs(y-prev.y)/(d-prev.d):0;
    const c=new T.Color(0xf4dfbd);
    c.lerp(new T.Color(0xc7b663).lerp(new T.Color(0x718048),shade),smoothstep(d,5.6,8)*(1-smoothstep(slope,.26,1.28)));
    if(expert){
      // Cool stone faces, silver grass and occasional snow clinging to
      // gentler slopes above the trees. The gravel stays unfrozen.
      c.multiply(new T.Color(.76,.93,1.14));
      const frost=smoothstep(y+noise*2+2.8*sin(.24*s+d*.61),68,79)
        *smoothstep(d,6.4,11)*(1-smoothstep(slope,.36,1.15));
      c.lerp(new T.Color(2.18,2.38,2.7),frost);
    }
    c.multiplyScalar((.86+noise*.047)*(1-.49*shade)*(1+.21*sin(.27*s+.15*d)));
    if(prev)v+=Math.hypot(d-prev.d,y-prev.y);
    prev={x:p.x+nx*d,y,z:p.z+nz*d,d,v,c};
    row.push(prev);
  }
  return row;
}

function geometry(xyz,rgb,indices,uv){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  if(indices)g.setIndex(indices);
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

export function createWorld(scene){
  const loader=new T.TextureLoader(),wind={value:0};
  const load=name=>{
    const texture=loader.load(new URL('../assets/'+name+'.webp',import.meta.url).href);
    texture.colorSpace=T.SRGBColorSpace;
    return texture;
  };
  const alpine=new URLSearchParams(location.search).get('scenery')==='alpine';
  const {sky,sun}=backdrop(scene,load(alpine?'alps':'kamen'));
  const rock=load(alpine?'rock':'granite');
  rock.wrapS=rock.wrapT=T.RepeatWrapping;
  rock.anisotropy=4;
  const surface=new T.MeshLambertMaterial({map:rock,side:T.DoubleSide,vertexColors:true});
  const ore=new T.MeshLambertMaterial({map:rock});
  const blade=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const grove=[foliage(load(alpine?'pine':'spruce'),wind),foliage(load(alpine?'tree':'fir'),wind)];
  const plane=new T.PlaneGeometry(1,1).translate(0,.5,0);
  const stone=new T.IcosahedronGeometry(1,0);
  const spine=[],tiles=[];
  const last=block*Math.ceil((LENGTH+80)/block);
  for(let s=-block;s<=last;s+=5)spine.push(sample(s));
  let seed=9212;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const mat=new T.Matrix4();
  function build(start){
    const group=new T.Group(),trees=[[],[]],rocks=[];
    const pos=[],colors=[],uv=[],ix=[],blades=[],tints=[];
    for(const side of [-1,1]){
      const rows=[];
      for(let i=0;i<=block/stride;i++){
        const s=start+i*stride,row=crossSection(s,side,spine);
        rows.push(row);
        for(let j=0;j<row.length;j++){
          const a=pos.length/3,b=a-row.length,{x,y,z,c,v}=row[j];
          pos.push(x,y,z);colors.push(c.r,c.g,c.b);uv.push(s/7,v/7);
          if(i&&j){
            if(side>0)ix.push(b-1,b,a-1, a-1,b,a);
            else ix.push(b-1,a-1,b, a-1,a,b);
          }
        }
      }
      // Interpolate the actual triangles for a solid root on rough banks.
      function point(t,d){
        const i=Math.floor(t/stride),a=rows[i],b=rows[i+1],f=t/stride-i;
        if(d>=min(a.at(-1).d,b.at(-1).d))return;
        let j=0;
        while(lerp(a[j+1].d,b[j+1].d,f)<d)j++;
        const g=clamp((d-lerp(a[j].d,b[j].d,f))/lerp(a[j+1].d-a[j].d,b[j+1].d-b[j].d,f),0,1);
        return new T.Vector3().copy(a[j+1]).multiplyScalar(min(1-f,g))
          .addScaledVector(b[j],min(f,1-g))
          .addScaledVector(f+g<=1?a[j]:b[j+1],abs(1-f-g));
      }
      for(let t=rand();t<block;t+=.18+.5*rand()){
        const d=6+2.35*rand()**2,p=point(t,d);
        const h=.11+.45*rand()**2;
        const tint=new T.Color(expert?0xc1afa0:0xdfb864).lerp(new T.Color(expert?0x659371:0x809141),rand());
        tint.multiplyScalar((.61+rand()*.51)*(1-.52*forest(start+t)));
        for(let i=0;i<10;i++){
          const x=p.x+.52*(rand()-.5),z=p.z+.52*(rand()-.5),y=p.y-.11;
          const w=.018+rand()*.024;
          blades.push(x-w,y,z-w,x+w,y,z+w,x+.3*(rand()-.34),y+h*(.65+rand()*.86),z+.28*(rand()-.5));
          for(const k of [.16,.16,1.28])tints.push(k*tint.r,k*tint.g,k*tint.b);
        }
      }
      for(let t=rand();t<block;t+=.75+1.9*rand()){
        const d=6.15+9*rand()**2,p=point(t,d);
        if(!p)continue;
        const size=min(d-5.7,.17+rand()**2*(expert?3.15:2.2));
        mat.makeRotationFromEuler(new T.Euler(rand(),rand()*4,rand()))
          .scale(new T.Vector3(size,size*.83,size*1.16)).setPosition(p);
        rocks.push([mat.clone(),new T.Color(expert?0xc6d3da:0xe8d5bf).multiplyScalar(.21+rand()*.78)]);
      }
      for(const [lo,hi,spacing] of [[6.4,9,1.32],[7.25,14,2.65],[13,22,2.92],[20,33,3.4],[31,49,4.2],[46,70,4.35],[64,91,5.4]]){
        for(let t=rand()*spacing;t<block;t+=spacing*(.52+.96*rand())){
          const s=t+start,cover=forest(s),d=lerp(lo,hi,rand()),p=point(t,d);
          const bush=lo<7;
          if(!p)continue;
          if(!bush && rand()>cover*.92+(side>0?.26:.034)+.12*sin(.054*s)+smoothstep(d,16,48)*.28)continue;
          const pine=rand()<(bush?.16:expert?.85:.70);
          const h=bush?.68+2*rand(): (8+rand()*15)*(.75+.34*cover);
          const w=min((d-4.95)*(expert?1.93:bush?1.96:2.66),h*(bush?1.3:pine?.56:.88)*(.75+.49*rand()));
          p.y-=h*(bush?.24:.064);
          const tint=new T.Color(0xffe5ac).lerp(new T.Color(0xb6d7ef),rand());
          if(expert)tint.multiply(new T.Color(.67,.96,1.21));
          if(!alpine&&!pine&&sin(s*.028+side*.8)+.65*cos(s*.11+d*.13)>(expert?.76:bush?.2:-.12)){
            tint.setRGB(2.45,1.03+.52*sin(d),.004);
          }
          tint.multiplyScalar((.72+rand()*.91)*(1-cover*.28)*(bush?.85:1));
          mat.makeScale(w,h,rand()<.5?.5:1).setPosition(p);
          trees[pine?0:1].push([mat.clone(),tint]);
        }
      }
    }
    const turf=new T.Mesh(geometry(blades,tints),blade);
    group.add(new T.Mesh(geometry(pos,colors,ix,uv),surface),turf);
    function scatter(geo,material,data){
      const mesh=new T.InstancedMesh(geo,material,data.length);
      data.forEach(([transform,tint],i)=>{
        mesh.setMatrixAt(i,transform);mesh.setColorAt(i,tint);
      });
      group.add(mesh);
      return mesh;
    }
    const boulders=scatter(stone,ore,rocks);
    trees.forEach((data,i)=>scatter(plane,grove[i],data));
    scene.add(group);
    const bounds=new T.Sphere().setFromPoints(rowsOfSpine(start));
    tiles.push({group,turf,boulders,bounds});
  }
  function rowsOfSpine(start){
    const points=[];
    for(let s=start;s<=start+block;s+=10)points.push(new T.Vector3().copy(sample(s)));
    return points;
  }
  for(let s=-block;s<last;s+=block)build(s);
  return (s,camera,dt)=>{
    wind.value+=dt;
    const shade=forest(s),wet=sample(s).mud;
    const canopy=shade*(.67+.22*sin(s*.29)+.11*sin(s*.71));
    sun.intensity=(expert?3.04:2.76)-1.73*canopy;
    scene.environmentIntensity=1.12-.42*canopy;
    scene.fog.density=.0051+.0039*shade+.0016*wet;
    sky.position.copy(camera.position);
    for(const tile of tiles){
      const distance=tile.bounds.distanceToPoint(camera.position);
      tile.group.visible=distance<558;
      tile.turf.visible=distance<95;
      tile.boulders.visible=distance<215;
    }
  };
}
