import {Canvas,useThree} from '@react-three/fiber';
import {CameraControls,useGLTF,Environment,Html,useTexture} from '@react-three/drei';
import {useEffect,useMemo,useRef} from 'react';
import * as THREE from 'three';
import {RestaurantModel,places as points} from './RestaurantModel';
import type {Table} from './main';
type Props={tables:Table[];selected:number|null;onSelect:(id:number)=>void;occupied:number[];low?:boolean;labels?:boolean;available?:number[];mode:'overview'|'top'|'table'|'guest'};
function FitModel({url,extent}:{url:string;extent:number}){const gltf=useGLTF(url);const object=useMemo(()=>{const o=gltf.scene.clone();const box=new THREE.Box3().setFromObject(o);const size=box.getSize(new THREE.Vector3());const scale=extent/Math.max(size.x,size.y,size.z);const center=box.getCenter(new THREE.Vector3());o.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);o.scale.setScalar(scale);return o},[gltf,extent]);return <primitive object={object}/>}
function Camera({selected,mode}:{selected:number|null;mode:Props['mode']}){
 const {size}=useThree();
 const control=useRef<CameraControls>(null);
 const saved=useRef<{eye:THREE.Vector3;target:THREE.Vector3}|null>(null);
 useEffect(()=>{
  const c=control.current;if(!c)return;
  const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const distance=Math.max(13,30*size.height/size.width);
  c.stop();
  if(mode==='top'){c.setLookAt(1,Math.max(20,distance),.01,1,0,0,animate)}else if(mode==='overview'||!selected){
   if(saved.current){const {eye,target}=saved.current;c.setLookAt(eye.x,eye.y,eye.z,target.x,target.y,target.z,animate);saved.current=null}
   else c.setLookAt(1,distance*.81,distance*.80,1,.35,0,animate);
  }else{
   if(!saved.current)saved.current={eye:c.getPosition(new THREE.Vector3()),target:c.getTarget(new THREE.Vector3())};
   const [x,z]=points[selected-1]||[0,0];
   if(mode==='guest')c.setLookAt(x+.12,1.45,z+1.06,x,.9,z-.7,animate);
   else c.setLookAt(x+1.7,3.8,z+3.7,x,.7,z,animate);
  }
 },[selected,mode,size.width,size.height]);
 return <CameraControls ref={control} makeDefault smoothTime={.26} minDistance={.65} maxDistance={48} maxPolarAngle={Math.PI*.47}/>;
}

function Windows(){
 const panorama=useTexture('/images/floor.webp');
 const glass=useMemo(()=>{const t=panorama.clone();t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(.3,.14);t.offset.set(.19,.83);t.needsUpdate=true;return t},[panorama]);
 useEffect(()=>()=>glass.dispose(),[glass]);
 return <group>{[-6.3,-4.55,-2.8,-1.05].map(x=><group key={x} position={[x,1.64,-5.09]}><mesh><planeGeometry args={[1.72,2.74]}/><meshBasicMaterial map={glass} color="#b4bba3"/></mesh>{[-.86,0,.86].map(dx=><mesh key={dx} position={[dx,0,.025]}><boxGeometry args={[.045,2.82,.06]}/><meshStandardMaterial color="#202b24"/></mesh>)}{[-1.35,.30,1.35].map(y=><mesh key={y} position={[0,y,.028]}><boxGeometry args={[1.76,.048,.07]}/><meshStandardMaterial color="#202b24"/></mesh>)}</group>)}</group>
}
function Floor({tables,selected,onSelect,occupied,mode,available,labels=true,low}:Props){
 function choose(id:number){if(!available||available.includes(id))onSelect(id)}
 return <><color attach="background" args={['#c1b5a3']}/><Environment files="/materials/studio.hdr" environmentIntensity={.72}/><hemisphereLight args={['#fff3d9','#524233',.44]}/><directionalLight position={[-7,11,-2]} intensity={2.1} castShadow={!low} shadow-mapSize={[1024,1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-normalBias={.026}/><RestaurantModel tables={tables} onSelect={choose}/><Windows/>
 {[[-5.65,4.7],[-5.6,-3.94],[.1,-4.42],[6.1,4.5],[8.7,-2.55]].map(([x,z],i)=><group position={[x,.02,z]} key={i}><FitModel extent={1.25+i%2*.55} url="/models/potted-monstera-plant.glb"/></group>)}
 {labels&&mode!=='guest'&&tables.map(t=>{const [x,z]=points[t.id-1]||[t.x,t.z];return <Html key={t.id} center position={[x,1.15,z]} zIndexRange={[1,0]}><button className={'mv-live-pin '+(t.id===selected?'chosen':'')} disabled={available!==undefined&&!available.includes(t.id)} onClick={()=>choose(t.id)} aria-label={'3D masa '+t.id}>{String(t.id).padStart(2,'0')}{occupied.includes(t.id)?' ●':''}</button></Html>})}
 <Camera selected={selected} mode={mode}/></>
}
export default function DiningScene(props:Props){return <Canvas frameloop="demand" shadows={!props.low} dpr={props.low?1:[1,1.3]} gl={{toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1}} camera={{position:[1,12,15],fov:34,near:.05,far:150}}><Floor {...props}/></Canvas>}
