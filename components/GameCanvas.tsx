"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { absoluteCells, createGame, ghostPiece, parseKey, type GameState, type Mode, type Vec3 } from "../lib/game";

export type CameraMoves = { left: Vec3; right: Vec3; up: Vec3; down: Vec3 };

type Props = { mode: Mode; game: GameState | null; onViewChange?: (moves: CameraMoves) => void };

export function GameCanvas({ mode, game, onViewChange }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | THREE.OrthographicCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const contentRef = useRef<THREE.Group | null>(null);
  const frameRef = useRef<number | null>(null);
  const cubeGeometryRef = useRef<THREE.BoxGeometry | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraModeRef = useRef<Mode | null>(null);
  const onViewChangeRef = useRef(onViewChange);
  const viewSignatureRef = useRef("");

  useEffect(() => { onViewChangeRef.current = onViewChange; }, [onViewChange]);

  const setCameraPreset = (preset: "iso" | "top") => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!(camera instanceof THREE.PerspectiveCamera) || !controls) return;
    if (preset === "top") camera.position.set(0, 22, 0.01);
    else camera.position.set(9.5, 11.5, 14.5);
    controls.target.set(0, 4, 0);
    controls.update();
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xa8f7ff, 0x081016, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(6, 12, 10);
    scene.add(key);
    const rim = new THREE.PointLight(0x38efff, 40, 30);
    rim.position.set(-6, 7, 6);
    scene.add(rim);

    const content = new THREE.Group();
    scene.add(content);
    sceneRef.current = scene;
    rendererRef.current = renderer;
    contentRef.current = content;
    cubeGeometryRef.current = new THREE.BoxGeometry(0.88, 0.88, 0.88, 1, 1, 1);

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      const camera = cameraRef.current;
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      } else if (camera instanceof THREE.OrthographicCamera) {
        const aspect = width / height;
        camera.left = -11 * aspect;
        camera.right = 11 * aspect;
        camera.top = 11;
        camera.bottom = -11;
        camera.updateProjectionMatrix();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    const clock = new THREE.Clock();
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      controlsRef.current?.update();
      const elapsed = clock.getElapsedTime();
      content.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || !object.userData.clearing) return;
        const pulse = (Math.sin(elapsed * 28) + 1) / 2;
        object.scale.setScalar(0.86 + pulse * 0.2);
        const material = object.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = 0.8 + pulse * 2.4;
        material.opacity = 0.68 + pulse * 0.32;
      });
      if (cameraRef.current) renderer.render(scene, cameraRef.current);
    };
    animate();
    resize();

    return () => {
      observer.disconnect();
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      cubeGeometryRef.current?.dispose();
      controlsRef.current?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      contentRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    const content = contentRef.current;
    const renderer = rendererRef.current;
    const mount = mountRef.current;
    const cubeGeometry = cubeGeometryRef.current;
    if (!scene || !content || !renderer || !mount || !cubeGeometry) return;

    while (content.children.length) {
      const child = content.children.pop();
      if (!child) continue;
      child.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Line) {
          const material = object.material;
          if (Array.isArray(material)) material.forEach((item) => item.dispose());
          else material.dispose();
          if (object.geometry !== cubeGeometry) object.geometry.dispose();
        }
      });
    }

    const display = game ?? createGame(mode);
    const is2d = mode === "2d";
    const width = display.width;
    const height = display.height;
    const depth = display.depth;
    content.rotation.set(0, 0, 0);

    if (cameraModeRef.current !== mode || !cameraRef.current) {
      controlsRef.current?.dispose();
      controlsRef.current = null;
      if (is2d) {
        const aspect = Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight);
        const camera = new THREE.OrthographicCamera(-11 * aspect, 11 * aspect, 11, -11, 0.1, 100);
        camera.position.set(0, 0, 28);
        camera.lookAt(0, 0, 0);
        cameraRef.current = camera;
      } else {
        const camera = new THREE.PerspectiveCamera(38, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 100);
        camera.position.set(9.5, 11.5, 14.5);
        camera.lookAt(0, 4, 0);
        cameraRef.current = camera;
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 4, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.085;
        controls.enablePan = false;
        controls.enableZoom = true;
        controls.rotateSpeed = 0.7;
        controls.zoomSpeed = 0.85;
        controls.minDistance = 8;
        controls.maxDistance = 26;
        controls.minPolarAngle = 0.03;
        controls.maxPolarAngle = Math.PI * 0.54;
        const reportView = () => {
          const forwardX = controls.target.x - camera.position.x;
          const forwardZ = controls.target.z - camera.position.z;
          const length = Math.hypot(forwardX, forwardZ) || 1;
          const snap = (x: number, z: number): Vec3 => Math.abs(x) >= Math.abs(z)
            ? [Math.sign(x) || 1, 0, 0]
            : [0, 0, Math.sign(z) || 1];
          const up = snap(forwardX / length, forwardZ / length);
          const right = snap(-forwardZ / length, forwardX / length);
          const moves: CameraMoves = {
            left: [-right[0], 0, -right[2]],
            right,
            up,
            down: [-up[0], 0, -up[2]],
          };
          const signature = `${moves.left.join(",")}|${moves.up.join(",")}`;
          if (signature !== viewSignatureRef.current) {
            viewSignatureRef.current = signature;
            onViewChangeRef.current?.(moves);
          }
        };
        controls.addEventListener("change", reportView);
        controls.update();
        reportView();
        controlsRef.current = controls;
      }
      cameraModeRef.current = mode;
    }

    if (is2d) {
      const points: number[] = [];
      for (let x = 0; x <= width; x += 1) points.push(x - width / 2, -height / 2, 0, x - width / 2, height / 2, 0);
      for (let y = 0; y <= height; y += 1) points.push(-width / 2, y - height / 2, 0, width / 2, y - height / 2, 0);
      const gridGeometry = new THREE.BufferGeometry();
      gridGeometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      content.add(new THREE.LineSegments(gridGeometry, new THREE.LineBasicMaterial({ color: 0x174653, transparent: true, opacity: 0.62 })));
    } else {
      const bounds = new THREE.BoxGeometry(width, height, depth);
      const edges = new THREE.EdgesGeometry(bounds);
      const well = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x38efff, transparent: true, opacity: 0.38 }));
      well.position.y = height / 2;
      content.add(well);
      bounds.dispose();
      const floor = new THREE.GridHelper(width, width, 0x38efff, 0x174653);
      floor.position.y = 0.01;
      content.add(floor);
      for (let y = 1; y < height; y += 1) {
        const plane = new THREE.GridHelper(width, width, 0x123641, 0x0b232c);
        plane.position.y = y;
        const materials = Array.isArray(plane.material) ? plane.material : [plane.material];
        materials.forEach((material) => { material.transparent = true; material.opacity = y % 2 === 0 ? 0.15 : 0.07; });
        content.add(plane);
      }
    }

    const worldPosition = ([x, y, z]: Vec3): Vec3 => is2d
      ? [x - width / 2 + 0.5, y - height / 2 + 0.5, 0]
      : [x - width / 2 + 0.5, y + 0.5, z - depth / 2 + 0.5];

    const addCube = (cell: Vec3, color: number, ghost = false, clearing = false) => {
      const material = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: ghost ? 0.08 : 0.22,
        roughness: 0.28,
        metalness: 0.18,
        transparent: ghost || clearing,
        opacity: ghost ? 0.2 : 1,
        depthWrite: !ghost && !clearing,
        wireframe: ghost,
      });
      const mesh = new THREE.Mesh(cubeGeometry, material);
      mesh.position.fromArray(worldPosition(cell));
      mesh.userData.clearing = clearing;
      content.add(mesh);
    };

    display.settled.forEach((color, key) => {
      const cell = parseKey(key);
      addCube(cell, color, false, display.status === "clearing" && display.clearingPlanes.includes(cell[1]));
    });
    if (display.status !== "clearing") {
      const ghost = ghostPiece(display);
      if (game && display.status !== "over") absoluteCells(ghost).forEach((cell) => addCube(cell, display.active.color, true));
      absoluteCells(display.active).forEach((cell) => addCube(cell, display.active.color));
    }

    const widthPx = mount.clientWidth || 1;
    const heightPx = mount.clientHeight || 1;
    renderer.setSize(widthPx, heightPx, false);
  }, [game, mode]);

  return <div className={`three-mount${mode === "3d" ? " orbit-enabled" : ""}`} ref={mountRef} aria-label={mode === "2d" ? "2D game board" : "Rotatable volumetric 3D game well"}>
    {mode === "3d" && <>
      <div className="camera-tools" aria-label="Camera view presets">
        <button onPointerDown={(event) => event.stopPropagation()} onClick={() => setCameraPreset("iso")}>ISO</button>
        <button onPointerDown={(event) => event.stopPropagation()} onClick={() => setCameraPreset("top")}>TOP</button>
      </div>
      <span className="orbit-hint">DRAG TO ORBIT · MOVEMENT FOLLOWS VIEW</span>
    </>}
  </div>;
}
