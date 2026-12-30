import {Canvas} from '@react-three/fiber';
import {Center,OrbitControls,Bounds,useGLTF,ContactShadows} from '@react-three/drei';
import {Suspense,Component,type ReactNode} from 'react';
import * as THREE from 'three';
function Model({url}:{url:string}){const {scene}=useGLTF(url);return <Center><primitive object={scene.clone()} /></Center>}
class Catch extends Component<{fallback:ReactNode;children:ReactNode},{error:boolean}>{state={error:false};static getDerivedStateFromError(){return {error:true}}render(){return this.state.error?this.props.fallback:this.props.children}}
export default function FoodViewer({url,poster}:{url:string;poster:string}){const fallback=<div className="food-fallback"><img src={poster} alt="Ürünün örnek görseli"/><span>3D kullanılamıyor · görsel önizleme</span></div>;return <Catch key={url} fallback={fallback}><Suspense fallback={fallback}><Canvas camera={{position:[3,2.1,3],fov:35}} dpr={[1,1.5]} gl={{antialias:true,toneMapping:THREE.ACESFilmicToneMapping}}><ambientLight intensity={1.3}/><directionalLight position={[4,7,5]} intensity={3}/><directionalLight position={[-4,3,-2]} intensity={1.2} color="#c2ded3"/><Bounds fit clip observe margin={1.18}><Model url={url}/></Bounds><ContactShadows position={[0,-.9,0]} opacity={.22} scale={8} blur={3}/><OrbitControls enablePan={false} minDistance={0.01} maxDistance={12}/></Canvas></Suspense></Catch>}
