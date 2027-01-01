import { memo, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Environment, useGLTF, useTexture } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import * as T from "three";
import type { Hall, SceneObject } from "../lib/types";
import { ZONES } from "./catalog";
import { Workshop } from "./build";

const MAPS = [
	"herringbone_parquet-Diffuse",
	"herringbone_parquet-nor_gl",
	"herringbone_parquet-Rough",
	"wood_table_001-Diffuse",
	"wood_table_001-nor_gl",
	"wood_table_001-Rough",
	"fabric_pattern_07-nor_gl",
].map((n) => `/materials/${n}.jpg`);
const MODELS = ["/models/dining_chair_02.glb", "/models/modern_arm_chair_01.glb", "/models/potted-monstera-plant.glb"];
let shared: Workshop | undefined;

export function useWorkshop() {
	const maps = useTexture(MAPS);
	const [classic, lounge, monstera] = useGLTF(MODELS);
	shared ??= new Workshop({ maps, classic: classic.scene, lounge: lounge.scene, monstera: monstera.scene });
	return shared;
}

export const ObjectNode = memo(function ObjectNode({
	object: o,
	workshop,
	onDown,
	onPick,
}: {
	object: SceneObject;
	workshop: Workshop;
	onDown?: (o: SceneObject, e: ThreeEvent<PointerEvent>) => void;
	onPick?: (o: SceneObject) => void;
}) {
	const key = JSON.stringify([o.kind, o.width, o.depth, o.height, o.props]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: geometri yalnızca anahtar değişince yenilenir
	const [model, release] = useMemo(() => workshop.acquire(o), [key, workshop]);
	useEffect(() => release, [release]);
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: 3D obje; erişilebilir karşılığı HTML etiketleri ve 2D plandır
		<group
			name={o.id}
			position={[o.x, o.y, o.z]}
			rotation-y={(o.rotation * Math.PI) / 180}
			onPointerDown={onDown && ((e) => onDown(o, e))}
			onClick={
				onPick &&
				((e) => {
					if (e.delta > 5) return;
					e.stopPropagation();
					onPick(o);
				})
			}
		>
			<primitive object={model} />
		</group>
	);
});

/** Masa kenarını izleyen ışıklı çizgi */
export function TableGlow({ object: o, color = "#ffcf8f" }: { object: SceneObject; color?: string }) {
	const geometry = useMemo(() => {
		const w = o.width / 2 + 0.045;
		const d = o.depth / 2 + 0.045;
		let curve: T.Curve<T.Vector3>;
		if (o.props.shape === "round")
			curve = new T.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => new T.Vector3(Math.sin((i / 48) * Math.PI * 2) * w, 0, Math.cos((i / 48) * Math.PI * 2) * d)), true);
		else {
			const path = new T.CurvePath<T.Vector3>();
			const c = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => new T.Vector3(x, 0, z));
			for (const [i, v] of c.entries()) path.add(new T.LineCurve3(v, c[(i + 1) % 4]));
			curve = path;
		}
		return new T.TubeGeometry(curve, 96, 0.013, 6, true);
	}, [o.width, o.depth, o.props.shape]);
	useEffect(() => () => geometry.dispose(), [geometry]);
	return (
		<group position={[o.x, o.y + o.height + 0.005, o.z]} rotation-y={(o.rotation * Math.PI) / 180}>
			<mesh geometry={geometry}>
				<meshBasicMaterial color={color} toneMapped={false} />
			</mesh>
		</group>
	);
}

export function ZoneNode({ object: o, strong, onDown }: { object: SceneObject; strong?: boolean; onDown?: (o: SceneObject, e: ThreeEvent<PointerEvent>) => void }) {
	const color = (ZONES[o.props.color] ?? ZONES.gold)[1];
	const edges = useMemo(() => new T.EdgesGeometry(new T.PlaneGeometry(o.width, o.depth)), [o.width, o.depth]);
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: 3D obje
		<group name={o.id} position={[o.x, 0.015, o.z]} rotation-x={-Math.PI / 2} onPointerDown={onDown && ((e) => onDown(o, e))}>
			<mesh>
				<planeGeometry args={[o.width, o.depth]} />
				<meshBasicMaterial color={color} transparent opacity={strong ? 0.3 : 0.13} depthWrite={false} />
			</mesh>
			<lineSegments geometry={edges}>
				<lineBasicMaterial color={color} />
			</lineSegments>
		</group>
	);
}

export function HallScene({
	hall,
	objects,
	low,
	onPick,
	onDown,
	children,
}: {
	hall: Hall;
	objects: SceneObject[];
	low?: boolean;
	onPick?: (o: SceneObject) => void;
	onDown?: (o: SceneObject, e: ThreeEvent<PointerEvent>) => void;
	children?: ReactNode;
}) {
	const workshop = useWorkshop();
	const light = useRef<T.DirectionalLight>(null);
	const reach = Math.max(hall.width, hall.depth) * 0.62 + 1;
	useEffect(() => {
		light.current?.shadow.camera.updateProjectionMatrix();
	});
	const lamps = low ? [] : objects.filter((o) => o.kind === "light").slice(0, 5);
	return (
		<>
			<Environment files="/materials/studio.hdr" environmentIntensity={0.5} />
			<hemisphereLight args={["#ffedcf", "#3c3528", 0.5]} />
			<directionalLight
				ref={light}
				position={[-reach * 0.55, reach * 1.05, reach * 0.35]}
				color="#ffe2b8"
				intensity={2.3}
				castShadow={!low}
				shadow-mapSize={[2048, 2048]}
				shadow-camera-left={-reach}
				shadow-camera-right={reach}
				shadow-camera-top={reach}
				shadow-camera-bottom={-reach}
				shadow-camera-far={reach * 4}
				shadow-normalBias={0.03}
				shadow-bias={-0.0004}
				shadow-radius={5}
			/>
			{lamps.map((o) => (
				<pointLight key={o.id} position={[o.x, o.y + (o.props.variant === "floor" ? 1.5 : -0.1), o.z + (o.y ? 0.12 : 0)]} color="#ffb866" intensity={o.props.variant === "sconce" ? 2.2 : 5} distance={5.5} decay={1.8} />
			))}
			<mesh position={[0, -0.001, 0]} rotation-x={-Math.PI / 2} receiveShadow material={workshop.floor(hall.surface, hall.width, hall.depth)}>
				<planeGeometry args={[hall.width, hall.depth]} />
			</mesh>
			<mesh position={[0, -0.135, 0]} material={workshop.wall("stone")}>
				<boxGeometry args={[hall.width + 0.24, 0.26, hall.depth + 0.24]} />
			</mesh>
			{objects.map((o) => (o.kind === "zone" ? null : <ObjectNode key={o.id} object={o} workshop={workshop} onPick={onPick} onDown={onDown} />))}
			{children}
		</>
	);
}
