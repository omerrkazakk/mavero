import { Canvas, useThree, useFrame } from "@react-three/fiber";
import {
	CameraControls,
	useGLTF,
	Environment,
	useTexture,
} from "@react-three/drei";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RestaurantModel, places as points } from "./RestaurantModel";
import type { Table } from "./main";
type Props = {
	tables: Table[];
	selected: number | null;
	onSelect: (id: number) => void;
	occupied: number[];
	progress?: number;
	onPreview?: (view: { id: number; image: string }) => void;
	low?: boolean;
	labels?: boolean;
	available?: number[];
	mode: "overview" | "top" | "table" | "guest";
};
function FitModel({ url, extent }: { url: string; extent: number }) {
	const gltf = useGLTF(url);
	const object = useMemo(() => {
		const o = gltf.scene.clone();
		const box = new THREE.Box3().setFromObject(o);
		const size = box.getSize(new THREE.Vector3());
		const scale = extent / Math.max(size.x, size.y, size.z);
		const center = box.getCenter(new THREE.Vector3());
		o.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
		o.scale.setScalar(scale);
		return o;
	}, [gltf, extent]);
	return <primitive object={object} />;
}
function Camera({
	selected,
	mode,
	progress,
	onPreview,
}: {
	progress?: number;
	onPreview?: (view: { id: number; image: string }) => void;
	selected: number | null;
	mode: Props["mode"];
}) {
	const { size, gl, scene, camera } = useThree();
	const control = useRef<CameraControls>(null);
	const saved = useRef<{ eye: THREE.Vector3; target: THREE.Vector3 } | null>(
		null,
	);
	useEffect(() => {
		const c = control.current;
		if (!c) return;
		const animate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
		const distance = Math.max(13, (30 * size.height) / size.width);
		c.stop();
		if (progress !== undefined) {
			const p = Math.min(1, Math.max(0, progress)),
				u = p * p * (3 - 2 * p),
				[x, z] = points[5];
			c.setLookAt(
				1 + (x + 0.55 - 1) * u + Math.sin(Math.PI * u) * 2.2,
				12 - 10.35 * u,
				15 + (z + 2.05 - 15) * u,
				x * u,
				0.4 + 0.45 * u,
				z * u,
				false,
			);
			return;
		}
		if (mode === "top") {
			c.setLookAt(1, Math.max(20, distance), 0.01, 1, 0, 0, animate);
		} else if (mode === "overview" || !selected) {
			if (saved.current) {
				const { eye, target } = saved.current;
				c.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, animate);
				saved.current = null;
			} else
				c.setLookAt(1, distance * 0.81, distance * 0.8, 1, 0.35, 0, animate);
		} else {
			if (!saved.current)
				saved.current = {
					eye: c.getPosition(new THREE.Vector3()),
					target: c.getTarget(new THREE.Vector3()),
				};
			const [x, z] = points[selected - 1] || [0, 0];
			if (mode === "guest")
				c.setLookAt(x + 0.12, 1.45, z + 1.06, x, 0.9, z - 0.7, animate);
			else c.setLookAt(x + 1.7, 3.8, z + 3.7, x, 0.7, z, animate);
		}
	}, [selected, mode, size.width, size.height, progress]);
	useEffect(() => {
		if (!selected || !onPreview || (mode !== "guest" && mode !== "table"))
			return;
		const timer = window.setTimeout(() => {
			const [x, z] = points[selected - 1] || [0, 0];
			const eye = camera.clone() as THREE.PerspectiveCamera;
			eye.aspect = 1.85;
			eye.position.set(x + 1.45, 1.42, z + 1.68);
			eye.lookAt(x, 0.86, z);
			eye.updateProjectionMatrix();
			const output = document.createElement("canvas");
			output.width = 420;
			output.height = 227;
			const ctx = output.getContext("2d");
			if (!ctx) return;
			gl.render(scene, eye);
			ctx.drawImage(gl.domElement, 0, 0, 420, 227);
			gl.render(scene, camera);
			onPreview({ id: selected, image: output.toDataURL("image/webp", 0.82) });
		}, 950);
		return () => window.clearTimeout(timer);
	}, [camera, gl, scene, selected, onPreview, mode]);
	return (
		<CameraControls
			ref={control}
			makeDefault
			smoothTime={0.26}
			minDistance={0.65}
			maxDistance={48}
			maxPolarAngle={Math.PI * 0.47}
		/>
	);
}

function Windows() {
	const panorama = useTexture("/images/floor.webp");
	const glass = useMemo(() => {
		const t = panorama.clone();
		t.colorSpace = THREE.SRGBColorSpace;
		t.repeat.set(0.3, 0.14);
		t.offset.set(0.19, 0.83);
		t.needsUpdate = true;
		return t;
	}, [panorama]);
	useEffect(() => () => glass.dispose(), [glass]);
	return (
		<group>
			{[-6.3, -4.55, -2.8, -1.05].map((x) => (
				<group key={x} position={[x, 1.64, -5.09]}>
					<mesh>
						<planeGeometry args={[1.72, 2.74]} />
						<meshBasicMaterial map={glass} color="#b4bba3" />
					</mesh>
					{[-0.86, 0, 0.86].map((dx) => (
						<mesh key={dx} position={[dx, 0, 0.025]}>
							<boxGeometry args={[0.045, 2.82, 0.06]} />
							<meshStandardMaterial color="#202b24" />
						</mesh>
					))}
					{[-1.35, 0.3, 1.35].map((y) => (
						<mesh key={y} position={[0, y, 0.028]}>
							<boxGeometry args={[1.76, 0.048, 0.07]} />
							<meshStandardMaterial color="#202b24" />
						</mesh>
					))}
				</group>
			))}
		</group>
	);
}
function Floor({
	tables,
	selected,
	onSelect,
	mode,
	available,
	low,
	progress,
	onPreview,
}: Props) {
	function choose(id: number) {
		if (!available || available.includes(id)) onSelect(id);
	}
	return (
		<>
			<color attach="background" args={["#c1b5a3"]} />
			<Environment files="/materials/studio.hdr" environmentIntensity={0.72} />
			<hemisphereLight args={["#fff3d9", "#524233", 0.44]} />
			<directionalLight
				position={[-7, 11, -2]}
				intensity={2.1}
				castShadow={!low}
				shadow-mapSize={[1024, 1024]}
				shadow-camera-left={-12}
				shadow-camera-right={12}
				shadow-camera-top={9}
				shadow-camera-bottom={-9}
				shadow-normalBias={0.026}
			/>
			<RestaurantModel tables={tables} onSelect={choose} />
			<Windows />
			{[
				[-5.65, 4.7],
				[-5.6, -3.94],
				[0.1, -4.42],
				[6.1, 4.5],
				[8.7, -2.55],
			].map(([x, z], i) => (
				<group position={[x, 0.02, z]} key={x}>
					<FitModel
						extent={1.25 + (i % 2) * 0.55}
						url="/models/potted-monstera-plant.glb"
					/>
				</group>
			))}
			<Camera
				onPreview={onPreview}
				selected={selected}
				mode={mode}
				progress={progress}
			/>
		</>
	);
}
function ProjectLabels({
	buttons,
	tables,
}: {
	buttons: RefObject<Map<number, HTMLButtonElement>>;
	tables: Table[];
}) {
	const point = useMemo(() => new THREE.Vector3(), []);
	useFrame(({ camera, size }) => {
		camera.updateMatrixWorld();
		for (const table of tables) {
			const el = buttons.current.get(table.id);
			if (!el) continue;
			const [x, z] = points[table.id - 1] || [table.x, table.z];
			point.set(x, 1.15, z).project(camera);
			el.hidden =
				point.z < -1 ||
				point.z > 1 ||
				Math.abs(point.x) > 1 ||
				Math.abs(point.y) > 1;
			el.style.left = ((point.x + 1) * size.width) / 2 + "px";
			el.style.top = ((1 - point.y) * size.height) / 2 + "px";
		}
	});
	return null;
}
export default function DiningScene(props: Props) {
	const buttons = useRef(new Map<number, HTMLButtonElement>());
	const withLabels = props.labels !== false && props.mode !== "guest";
	return (
		<div
			className="mv-live-scene"
			style={{
				position: "relative",
				width: "100%",
				height: "100%",
				overflow: "hidden",
			}}
		>
			<Canvas
				frameloop="demand"
				shadows={!props.low}
				dpr={props.low ? 1 : [1, 1.3]}
				gl={{
					toneMapping: THREE.ACESFilmicToneMapping,
					toneMappingExposure: 1,
				}}
				camera={{ position: [1, 12, 15], fov: 34, near: 0.05, far: 150 }}
			>
				<Floor {...props} />
				{withLabels && (
					<ProjectLabels tables={props.tables} buttons={buttons} />
				)}
			</Canvas>
			{withLabels &&
				props.tables.map((t) => (
					<button
						key={t.id}
						type="button"
						style={{
							position: "absolute",
							transform: "translate(-50%,-50%)",
							left: "-200px",
							top: "-200px",
						}}
						ref={(el) => {
							if (el) buttons.current.set(t.id, el);
							else buttons.current.delete(t.id);
						}}
						aria-label={"3D masa " + t.id}
						className={
							"mv-live-pin " + (t.id === props.selected ? "chosen" : "")
						}
						disabled={
							props.available !== undefined && !props.available.includes(t.id)
						}
						onClick={() => props.onSelect(t.id)}
					>
						{String(t.id).padStart(2, "0")}
						{props.occupied.includes(t.id) ? " ●" : ""}
					</button>
				))}
		</div>
	);
}
