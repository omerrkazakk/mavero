import {useMemo,useEffect} from 'react';
import {useTexture} from '@react-three/drei';
import * as T from 'three';
import type {Table} from './main';
export const places:[number,number][]=[[-3.65,-2.65],[-.95,-2.65],[1.65,-2.65],[-3.65,-.05],[-.95,-.05],[1.65,-.05],[4.45,-.05],[-3.65,2.85],[-.95,2.85],[1.65,2.85],[4.45,2.85],[7.6,1.55]];
const vec=(list:number[][])=>list.map(([x,y])=>new T.Vector2(x,y));
const lathe=(list:number[][])=>new T.LatheGeometry(vec(list),32);
type Placement={p:number[];r:number;s:number[]};
export function RestaurantModel({tables,onSelect}:{tables:Table[];onSelect:(id:number)=>void}){
 const textures=useTexture(['herringbone_parquet-Diffuse','herringbone_parquet-nor_gl','herringbone_parquet-Rough','wood_table_001-Diffuse','wood_table_001-nor_gl','wood_table_001-Rough','fabric_pattern_07-nor_gl'].map(n=>'/materials/'+n+'.jpg'));
 const room=useMemo(()=>{
 const world=new T.Group(),mats:T.Material[]=[],geos:T.BufferGeometry[]=[],maps=textures.map(t=>t.clone());maps.forEach((t,i)=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(i<3?6:1,i<3?4:1);if(i===0||i===3)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true});
 const mat=(p:T.MeshStandardMaterialParameters)=>{const m=new T.MeshStandardMaterial(p);mats.push(m);return m};
 const walnut=mat({map:maps[3],normalMap:maps[4],roughnessMap:maps[5],color:'#b99977',roughness:.6});
 const green=mat({color:'#324937',normalMap:maps[6],normalScale:new T.Vector2(.12,.12),roughness:.84});
 const brass=mat({color:'#c59c60',metalness:.85,roughness:.3}),ceramic=mat({color:'#f4ead9',roughness:.25}),iron=mat({color:'#242b25',metalness:.65,roughness:.45}),linen=mat({color:'#cec2a5',roughness:.9}),light=mat({color:'#ffc775',emissive:'#ffb655',emissiveIntensity:1.8});
 const glass=mat({color:'#f5eee1',transparent:true,opacity:.34,metalness:.25,roughness:.10,side:T.DoubleSide,depthWrite:false});
 const floorMat=mat({map:maps[0],normalMap:maps[1],roughnessMap:maps[2],roughness:.74,color:'#af9279'});
 const stone=mat({color:'#bfb296',roughness:.6}),wall=mat({color:'#45503d',roughness:.88});
 const batches=new Map<string,{geo:T.BufferGeometry;material:T.Material;poses:Placement[];ids:number[]}>();
 function part(name:string,geo:()=>T.BufferGeometry,material:T.Material,p:number[],s=[1,1,1],r=0,id=0){
 let batch=batches.get(name);if(!batch){const g=geo();geos.push(g);batch={geo:g,material,poses:[],ids:[]};batches.set(name,batch)}
 batch.poses.push({p,r,s});batch.ids.push(id)
 }
 const box=()=>new T.BoxGeometry(),orb=()=>new T.SphereGeometry(1,20,14);
 function block(n:string,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=0,id=0){part(n,box,m,[x,y,z],[w,h,d],r,id)}
 block('parquet',floorMat,1,-.17,0,18,.32,10.7);block('rear wall',wall,1,1.65,-5.2,18,3.3,.14);
 block('terrace',stone,-6.85,.018,0,2.15,.07,10.5);
 for(const x of [-7.9,-5.8])for(let z=-4.8;z<5;z+=1.2){block('rail',iron,x,.53,z,.044,1.06,.044)}
 for(const x of [-7.9,-5.8])block('rail',iron,x,1.05,0,.05,.06,10.4);
 block('bar',green,4.15,.54,-3.95,6.6,1.08,.84);block('marble',stone,4.15,1.11,-3.95,6.8,.09,.98);
 for(let x=.93;x<7.45;x+=.115)block('bar ribs',walnut,x,.54,-3.51,.044,1.05,.05);
 for(let y=1.28;y<3.16;y+=.56){
 block('shelf',walnut,4.15,y,-4.9,6.8,.06,.43);block('strip',light,4.15,y-.038,-4.73,6.64,.012,.018);
 for(let k=0;k<23;k++){const x=.94+k*.276;part('bottle',()=>lathe([[.044,0],[.047,.14],[.029,.177],[.019,.19],[.019,.255],[0,.255]]),k%2?green:brass,[x,y+.031,-4.86],[1,.75+(k%4)*.12,1])}}
 for(const x of [1.7,3.9,6.1]){part('brass dome',()=>lathe([[.39,0],[.38,.07],[.29,.20],[.12,.28],[.06,.29],[.04,.37]]),brass,[x,2.05,-3.88]);block('flex',iron,x,2.81,-3.88,.012,.92,.012);part('lamp glow',()=>new T.CylinderGeometry(.365,.365,.012,32),light,[x,2.055,-3.88])}
 for(const x of [1.7,2.8,3.9,5,6.1]){part('stool',()=>lathe([[.27,0],[.26,.055],[.045,.095],[.04,.68],[.24,.69],[.26,.74]]),brass,[x,0,-3.12]);part('stool cushion',orb,green,[x,.76,-3.12],[.26,.065,.26])}
 block('VIP wall',wall,9.7,1.45,.7,.15,2.9,8.5);block('banquette',green,8.92,.45,.95,.72,.28,6.7);
 for(let z=-2.28;z<4.3;z+=.19)part('velvet channels',orb,green,[9.24,.83,z],[.16,.47,.125]);
 const plate=()=>lathe([[0,0],[.092,0],[.146,.012],[.162,.024],[.161,.03],[.137,.022],[.104,.011],[0,.011]]);
 const stem=()=>lathe([[0,0],[.038,0],[.04,.003],[.007,.008],[.005,.085],[.014,.091],[.043,.115],[.049,.151],[.044,.185],[.041,.185],[.046,.151],[.04,.118],[.012,.095],[0,.093]]);
 const chairBack=()=>{const pts=[];for(let j=0;j<=24;j++){const a=-1.27+2.54*j/24;pts.push(new T.Vector2(.33*Math.sin(a),.29*Math.cos(a)))}for(let j=24;j>=0;j--){const a=-1.27+2.54*j/24;pts.push(new T.Vector2(.28*Math.sin(a),.24*Math.cos(a)))}const geometry=new T.ExtrudeGeometry(new T.Shape(pts),{depth:.30,bevelEnabled:true,bevelSegments:4,bevelSize:.032,bevelThickness:.035,steps:1});geometry.rotateX(-Math.PI/2);return geometry};
 for(const table of tables){const [x,z]=places[table.id-1]||[table.x,table.z],id=table.id;const radius=table.capacity>4?.78:.59;
 part('pedestal',()=>lathe([[.32,0],[.34,.018],[.31,.04],[.12,.06],[.073,.09],[.074,.68],[.24,.72]]),iron,[x,.016,z],undefined,0,id);
 if(id<=3||id===8||id===10)part('round top',()=>lathe([[0,0],[.97,0],[1,.013],[1,.047],[.986,.055],[0,.055]]),walnut,[x,.735,z],[radius,1,radius],0,id);
 else block('walnut top',walnut,x,.762,z,radius*2,.063,radius*1.84,0,id);
 part('candle base',()=>lathe([[.048,0],[.05,.006],[.012,.016],[.009,.134],[.03,.145]]),brass,[x,.795,z],undefined,0,id);part('candle shade',()=>lathe([[.069,0],[.068,.012],[.042,.079],[.038,.081]]),light,[x,.934,z],undefined,0,id);
 for(let j=0;j<table.capacity;j++){
 const a=j*2*Math.PI/table.capacity+(table.capacity===4?Math.PI/4:0),sin=Math.sin(a),cos=Math.cos(a),cx=x+sin*(radius+.33),cz=z+cos*(radius+.33);
 part('seat',orb,green,[cx,.43,cz],[.32,.09,.29],a,id);part('curved velvet back',chairBack,green,[cx,.47,cz],[1,1,1],a+Math.PI,id);
 for(const [u,v] of [[-.21,-.18],[.21,-.18],[-.21,.18],[.21,.18]]){part('tapered leg',()=>new T.CylinderGeometry(.026,.017,.39,8),walnut,[cx+u*cos+v*sin,.205,cz-u*sin+v*cos],undefined,a,id)}
 const px=x+sin*radius*.64,pz=z+cos*radius*.64;
 part('plate',plate,ceramic,[px,.798,pz],undefined,0,id);block('napkin',linen,px,.816,pz,.155,.022,.107,a,id);
 part('stemware',stem,glass,[px+cos*.11-sin*.15,.797,pz-sin*.11-cos*.15],undefined,0,id);
 for(const offset of [-.183,.182])block('cutlery',brass,px+cos*offset,.805,pz-sin*offset,.017,.009,.19,a,id)
 }}
 const node=new T.Object3D();for(const batch of batches.values()){
 const mesh=new T.InstancedMesh(batch.geo,batch.material,batch.poses.length);mesh.castShadow=batch.material!==glass;mesh.receiveShadow=true;mesh.userData.tableIds=batch.ids;
 batch.poses.forEach(({p,s,r},i)=>{node.position.fromArray(p);node.scale.fromArray(s);node.rotation.set(0,r,0);node.updateMatrix();mesh.setMatrixAt(i,node.matrix)});world.add(mesh)}
 return {world,dispose:()=>{world.children.forEach(o=>(o as T.InstancedMesh).dispose());geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());maps.forEach(t=>t.dispose())}}
 },[textures[0],tables]);
 useEffect(()=>room.dispose,[room]);
 return <primitive object={room.world} onClick={(event:{object:T.Object3D;instanceId?:number;stopPropagation:()=>void})=>{const id=event.object.userData.tableIds?.[event.instanceId??-1];if(id){event.stopPropagation();onSelect(id)}}}/>;
}

