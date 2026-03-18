import { useRef, useEffect, useCallback } from "react";
import * as THREE from "three";
import { TopicWithConversations, TopicLink } from "@/lib/knowledgeDb";

interface KnowledgeSphereProps {
  topics: TopicWithConversations[];
  links: TopicLink[];
  selectedTopicId: string | null;
  onTopicClick: (topic: TopicWithConversations) => void;
  onTopicHover: (topic: TopicWithConversations | null, event?: MouseEvent) => void;
}

interface Node3D {
  id: string;
  topic: TopicWithConversations;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  isCenter: boolean;
  labelEl?: HTMLDivElement;
}

export default function KnowledgeSphere({
  topics,
  links,
  selectedTopicId,
  onTopicClick,
  onTopicHover,
}: KnowledgeSphereProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    camera: THREE.PerspectiveCamera | null;
    pivot: THREE.Group | null;
    nodeMeshes: THREE.Mesh[];
    nodes: Node3D[];
    raf: number | null;
    autoSpin: boolean;
    dragging: boolean;
    prev: { x: number; y: number };
    vel: { x: number; y: number };
    raycaster: THREE.Raycaster;
    mouse: THREE.Vector2;
    disposed: boolean;
  }>({
    renderer: null, scene: null, camera: null, pivot: null,
    nodeMeshes: [], nodes: [], raf: null, autoSpin: true,
    dragging: false, prev: { x: 0, y: 0 }, vel: { x: 0, y: 0 },
    raycaster: new THREE.Raycaster(), mouse: new THREE.Vector2(),
    disposed: false,
  });

  const topicsRef = useRef(topics);
  const linksRef = useRef(links);
  const onTopicClickRef = useRef(onTopicClick);
  const onTopicHoverRef = useRef(onTopicHover);
  topicsRef.current = topics;
  linksRef.current = links;
  onTopicClickRef.current = onTopicClick;
  onTopicHoverRef.current = onTopicHover;

  const buildGraph = useCallback(() => {
    const s = stateRef.current;
    if (!s.pivot || !s.camera) return;

    // Clear
    while (s.pivot.children.length) s.pivot.remove(s.pivot.children[0]);
    s.nodeMeshes = [];
    // Remove old labels
    s.nodes.forEach((n) => n.labelEl?.remove());

    const currentTopics = topicsRef.current;
    const currentLinks = linksRef.current;
    if (currentTopics.length === 0) { s.nodes = []; return; }

    const centerTopic = currentTopics[0];
    const nodeMap = new Map<string, Node3D>();
    const nodes: Node3D[] = currentTopics.map((t, i) => {
      const isCenter = i === 0;
      const n = currentTopics.length;
      let x = 0, y = 0, z = 0;
      if (!isCenter) {
        const phi = Math.acos(1 - 2 * (i + 0.5) / n);
        const th = Math.PI * (1 + Math.sqrt(5)) * i;
        const r = 90;
        x = r * Math.sin(phi) * Math.cos(th);
        y = r * Math.cos(phi);
        z = r * Math.sin(phi) * Math.sin(th);
      }
      const node: Node3D = { id: t.id, topic: t, x, y, z, vx: 0, vy: 0, vz: 0, isCenter };
      nodeMap.set(t.id, node);
      return node;
    });

    // Build link objects
    const linkObjs = currentLinks
      .map((l) => ({ s: nodeMap.get(l.source), t: nodeMap.get(l.target) }))
      .filter((l): l is { s: Node3D; t: Node3D } => !!l.s && !!l.t);

    // 3D force relaxation (80 iterations)
    const center = nodes[0];
    for (let iter = 0; iter < 80; iter++) {
      const alpha = 1 - iter / 80;
      // Repulsion
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
          const d2 = dx * dx + dy * dy + dz * dz + 0.01;
          const d = Math.sqrt(d2);
          const f = -180 / d2 * alpha;
          a.vx += f * dx / d; a.vy += f * dy / d; a.vz += f * dz / d;
          b.vx -= f * dx / d; b.vy -= f * dy / d; b.vz -= f * dz / d;
        }
      }
      // Attraction along links
      linkObjs.forEach(({ s, t }) => {
        const dx = t.x - s.x, dy = t.y - s.y, dz = t.z - s.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01;
        const f = (d - 80) * 0.025 * alpha;
        s.vx += f * dx / d; s.vy += f * dy / d; s.vz += f * dz / d;
        t.vx -= f * dx / d; t.vy -= f * dy / d; t.vz -= f * dz / d;
      });
      // Center gravity
      nodes.forEach((nd) => {
        nd.vx -= nd.x * 0.01 * alpha;
        nd.vy -= nd.y * 0.01 * alpha;
        nd.vz -= nd.z * 0.01 * alpha;
        nd.x += nd.vx * 0.4; nd.y += nd.vy * 0.4; nd.z += nd.vz * 0.4;
        nd.vx *= 0.7; nd.vy *= 0.7; nd.vz *= 0.7;
      });
      center.x = center.y = center.z = 0;
    }

    // Edges
    const edgePts: number[] = [];
    linkObjs.forEach(({ s, t }) => {
      edgePts.push(s.x, s.y, s.z, t.x, t.y, t.z);
    });
    if (edgePts.length) {
      const eg = new THREE.BufferGeometry();
      eg.setAttribute("position", new THREE.Float32BufferAttribute(edgePts, 3));
      s.pivot.add(new THREE.LineSegments(eg,
        new THREE.LineBasicMaterial({ color: 0xaabbff, transparent: true, opacity: 0.7, linewidth: 1 })));
    }

    // Nodes as meshes
    const geo = new THREE.SphereGeometry(1, 10, 10);
    nodes.forEach((nd) => {
      const r = nd.isCenter ? 12 : 7;
      const color = new THREE.Color(nd.topic.color);
      const mat = new THREE.MeshPhongMaterial({
        color,
        emissive: color.clone().multiplyScalar(0.35),
        shininess: 60,
        transparent: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.setScalar(r);
      mesh.position.set(nd.x, nd.y, nd.z);
      mesh.userData = { node: nd };
      s.pivot.add(mesh);
      s.nodeMeshes.push(mesh);

      // Glow halo for center
      if (nd.isCenter) {
        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(1, 16, 16),
          new THREE.MeshBasicMaterial({
            color, transparent: true, opacity: 0.12, side: THREE.BackSide,
          })
        );
        halo.scale.setScalar(r * 2.2);
        halo.position.copy(mesh.position);
        s.pivot.add(halo);
      }
    });

    // HTML labels
    const wrapper = containerRef.current;
    if (wrapper) {
      nodes.forEach((nd) => {
        const el = document.createElement("div");
        el.style.cssText = `position:absolute;font-size:${nd.isCenter ? "11px" : "9px"};
          font-weight:${nd.isCenter ? "500" : "400"};
          color:${nd.topic.color};pointer-events:none;white-space:nowrap;
          transform:translate(-50%,-50%);
          text-shadow:0 0 8px ${nd.topic.color}88,0 1px 3px #000;`;
        el.textContent = nd.topic.label;
        wrapper.appendChild(el);
        nd.labelEl = el;
      });
    }

    s.nodes = nodes;
    s.camera.position.z = 260;
  }, []);

  // Init Three.js scene
  useEffect(() => {
    const mount = mountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    const s = stateRef.current;
    s.disposed = false;

    const W = mount.clientWidth, H = mount.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(W, H);
    renderer.setClearColor(0x080812, 1);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x080812, 0.006);

    const camera = new THREE.PerspectiveCamera(52, W / H, 0.1, 2000);
    camera.position.z = 260;

    scene.add(new THREE.AmbientLight(0xffffff, 0.12));
    const pl1 = new THREE.PointLight(0x8877ff, 2, 800);
    pl1.position.set(120, 150, 200);
    scene.add(pl1);
    const pl2 = new THREE.PointLight(0x4499ff, 1, 600);
    pl2.position.set(-150, -80, 100);
    scene.add(pl2);

    const pivot = new THREE.Group();
    scene.add(pivot);

    // Stars
    const sp = new Float32Array(6000);
    for (let i = 0; i < 6000; i++) sp[i] = (Math.random() - 0.5) * 3000;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({
      color: 0xffffff, size: 0.5, transparent: true, opacity: 0.3,
    })));

    s.renderer = renderer;
    s.scene = scene;
    s.camera = camera;
    s.pivot = pivot;

    // Mouse interactions
    const cvs = renderer.domElement;
    cvs.style.cursor = "grab";

    const onMouseDown = (e: MouseEvent) => {
      s.dragging = true;
      s.prev = { x: e.clientX, y: e.clientY };
      s.vel = { x: 0, y: 0 };
      cvs.style.cursor = "grabbing";
    };
    const onMouseUp = () => {
      s.dragging = false;
      cvs.style.cursor = "grab";
    };
    const onMouseMove = (e: MouseEvent) => {
      if (s.dragging && s.pivot) {
        s.vel.x = (e.clientY - s.prev.y) * 0.009;
        s.vel.y = (e.clientX - s.prev.x) * 0.009;
        s.pivot.rotation.x += s.vel.x;
        s.pivot.rotation.y += s.vel.y;
        s.prev = { x: e.clientX, y: e.clientY };
      } else {
        doHover(e);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (s.camera) {
        s.camera.position.z = Math.max(100, Math.min(700, s.camera.position.z + e.deltaY * 0.4));
      }
    };
    const onClick = (e: MouseEvent) => {
      // Raycast to find clicked node
      if (!s.camera || !mount) return;
      const rect = mount.getBoundingClientRect();
      s.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      s.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      s.raycaster.setFromCamera(s.mouse, s.camera);
      const hits = s.raycaster.intersectObjects(s.nodeMeshes);
      if (hits.length) {
        const nd = hits[0].object.userData.node as Node3D;
        onTopicClickRef.current(nd.topic);
      }
    };

    cvs.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    cvs.addEventListener("wheel", onWheel, { passive: false });
    cvs.addEventListener("click", onClick);

    // Hover
    function doHover(e: MouseEvent) {
      if (!s.camera || !mount) return;
      const rect = mount.getBoundingClientRect();
      s.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      s.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      s.raycaster.setFromCamera(s.mouse, s.camera);
      const hits = s.raycaster.intersectObjects(s.nodeMeshes);
      if (hits.length) {
        const nd = hits[0].object.userData.node as Node3D;
        onTopicHoverRef.current(nd.topic, e);
        cvs.style.cursor = "pointer";
      } else {
        onTopicHoverRef.current(null);
        cvs.style.cursor = s.dragging ? "grabbing" : "grab";
      }
    }

    // Animation loop
    function loop() {
      if (s.disposed) return;
      s.raf = requestAnimationFrame(loop);
      if (s.pivot) {
        if (s.autoSpin && !s.dragging) {
          s.pivot.rotation.y += 0.005;
          s.pivot.rotation.x += 0.001;
        } else if (!s.dragging) {
          s.vel.x *= 0.93;
          s.vel.y *= 0.93;
          s.pivot.rotation.x += s.vel.x;
          s.pivot.rotation.y += s.vel.y;
        }
        s.pivot.updateMatrixWorld(true);
      }
      if (s.renderer && s.scene && s.camera) {
        s.renderer.render(s.scene, s.camera);
      }
      updateLabels();
    }

    function updateLabels() {
      if (!s.pivot || !s.camera || !mount) return;
      const W = mount.clientWidth, H = mount.clientHeight;
      const fH = H * 0.5 / Math.tan(s.camera.fov * Math.PI / 360);
      s.nodes.forEach((nd) => {
        if (!nd.labelEl) return;
        const wp = new THREE.Vector3(nd.x, nd.y, nd.z).applyMatrix4(s.pivot!.matrixWorld);
        const v = wp.clone().project(s.camera!);
        const px = (v.x * 0.5 + 0.5) * W;
        const py = (-v.y * 0.5 + 0.5) * H;
        const r = nd.isCenter ? 12 : 7;
        const screenR = (r * fH) / s.camera!.position.distanceTo(wp);
        if (v.z < 1 && px > 5 && px < W - 5 && py > 5 && py < H - 5) {
          nd.labelEl.style.display = "block";
          nd.labelEl.style.left = px + "px";
          nd.labelEl.style.top = (py + screenR + 3) + "px";
          const dist = s.camera!.position.distanceTo(wp);
          nd.labelEl.style.opacity = Math.max(0.1, Math.min(1, 1 - (dist - 200) / 300)).toFixed(2);
        } else {
          nd.labelEl.style.display = "none";
        }
      });
    }

    // Build and start
    buildGraph();
    loop();

    // Resize
    const onResize = () => {
      if (!mount || !s.renderer || !s.camera) return;
      const w = mount.clientWidth, h = mount.clientHeight;
      s.camera.aspect = w / h;
      s.camera.updateProjectionMatrix();
      s.renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    return () => {
      s.disposed = true;
      if (s.raf) cancelAnimationFrame(s.raf);
      s.nodes.forEach((n) => n.labelEl?.remove());
      cvs.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      cvs.removeEventListener("wheel", onWheel);
      cvs.removeEventListener("click", onClick);
      ro.disconnect();
      s.renderer?.dispose();
      if (mount.contains(cvs)) mount.removeChild(cvs);
      s.renderer = null;
      s.scene = null;
      s.camera = null;
      s.pivot = null;
    };
  }, [buildGraph]);

  // Rebuild graph when data changes
  useEffect(() => {
    buildGraph();
  }, [topics, links, buildGraph]);

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />
      <div className="absolute bottom-3 right-3 text-[10px] text-muted-foreground/30">
        拖动旋转 · 滚轮缩放
      </div>
    </div>
  );
}
