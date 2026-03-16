import { useRef, useMemo, useState, useCallback } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Text, Billboard } from "@react-three/drei";
import * as THREE from "three";
import { TopicWithConversations, TopicLink } from "@/lib/knowledgeDb";

interface KnowledgeSphereProps {
  topics: TopicWithConversations[];
  links: TopicLink[];
  selectedTopicId: string | null;
  onTopicClick: (topic: TopicWithConversations) => void;
}

// Fibonacci sphere distribution
function fibonacciSphere(n: number, radius: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    points.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius));
  }
  return points;
}

interface TopicNodeProps {
  topic: TopicWithConversations;
  position: THREE.Vector3;
  isSelected: boolean;
  maxWeight: number;
  onClick: () => void;
}

function TopicNode({ topic, position, isSelected, maxWeight, onClick }: TopicNodeProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const baseSize = 0.15 + (topic.weight / Math.max(maxWeight, 1)) * 0.45;
  const targetScale = isSelected ? 1.5 : hovered ? 1.3 : 1;
  const scaleRef = useRef(1);

  useFrame((_, delta) => {
    if (meshRef.current) {
      scaleRef.current += (targetScale - scaleRef.current) * Math.min(delta * 8, 1);
      meshRef.current.scale.setScalar(scaleRef.current);
    }
  });

  const color = useMemo(() => new THREE.Color(topic.color), [topic.color]);
  const emissiveIntensity = isSelected ? 0.8 : hovered ? 0.4 : 0.15;

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = "auto"; }}
      >
        <sphereGeometry args={[baseSize, 24, 24]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          transparent
          opacity={isSelected ? 1 : 0.85}
          roughness={0.3}
          metalness={0.1}
        />
      </mesh>

      {/* Outer glow ring */}
      {(isSelected || hovered) && (
        <mesh>
          <ringGeometry args={[baseSize * 1.3, baseSize * 1.5, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Label */}
      <Billboard>
        <Text
          position={[0, baseSize + 0.2, 0]}
          fontSize={0.12}
          color={isSelected ? "#ffffff" : "#a0aec0"}
          anchorX="center"
          anchorY="bottom"
          outlineWidth={0.01}
          outlineColor="#000000"
        >
          {topic.label}
        </Text>
        {(isSelected || hovered) && (
          <Text
            position={[0, baseSize + 0.08, 0]}
            fontSize={0.07}
            color="#718096"
            anchorX="center"
            anchorY="bottom"
          >
            {`热度 ${topic.weight} · ${topic.conversations.length} 对话`}
          </Text>
        )}
      </Billboard>
    </group>
  );
}

function LinkLine({ start, end, weight }: { start: THREE.Vector3; end: THREE.Vector3; weight: number }) {
  const ref = useRef<THREE.Line>(null);

  useMemo(() => {
    if (ref.current) {
      ref.current.geometry.setFromPoints([start, end]);
    }
  }, [start, end]);

  const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints([start, end]), [start, end]);
  const material = useMemo(() => new THREE.LineBasicMaterial({ color: "#4a5568", transparent: true, opacity: 0.15 + weight * 0.1 }), [weight]);

  return <primitive ref={ref} object={new THREE.Line(geometry, material)} />;
}

function RotatingGroup({ children }: { children: React.ReactNode }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.05;
    }
  });

  return <group ref={groupRef}>{children}</group>;
}

function ParticleField() {
  const count = 200;
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 8;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 8;
    }
    return pos;
  }, []);

  const ref = useRef<THREE.Points>(null);
  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.y += delta * 0.02;
      ref.current.rotation.x += delta * 0.01;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.015} color="#4a5568" transparent opacity={0.4} sizeAttenuation />
    </points>
  );
}

function Scene({ topics, links, selectedTopicId, onTopicClick }: KnowledgeSphereProps) {
  const { camera } = useThree();
  
  const radius = Math.max(1.5, topics.length * 0.12);
  const positions = useMemo(() => fibonacciSphere(topics.length, radius), [topics.length, radius]);
  const maxWeight = useMemo(() => Math.max(...topics.map((t) => t.weight), 1), [topics]);

  const posMap = useMemo(() => {
    const map: Record<string, THREE.Vector3> = {};
    topics.forEach((t, i) => {
      if (positions[i]) map[t.id] = positions[i];
    });
    return map;
  }, [topics, positions]);

  // Auto-zoom
  useMemo(() => {
    const dist = radius * 3;
    camera.position.set(0, 0, dist);
  }, [radius, camera]);

  return (
    <>
      <ambientLight intensity={0.4} />
      <pointLight position={[5, 5, 5]} intensity={0.8} />
      <pointLight position={[-5, -3, -5]} intensity={0.3} color="#00b8d4" />

      <ParticleField />

      <RotatingGroup>
        {/* Wireframe sphere guide */}
        <mesh>
          <sphereGeometry args={[radius, 32, 32]} />
          <meshBasicMaterial color="#1a202c" wireframe transparent opacity={0.05} />
        </mesh>

        {/* Links */}
        {links.map((link, i) => {
          const start = posMap[link.source];
          const end = posMap[link.target];
          if (!start || !end) return null;
          return <LinkLine key={i} start={start} end={end} weight={link.weight} />;
        })}

        {/* Topic nodes */}
        {topics.map((topic, i) => (
          <TopicNode
            key={topic.id}
            topic={topic}
            position={positions[i] || new THREE.Vector3()}
            isSelected={selectedTopicId === topic.id}
            maxWeight={maxWeight}
            onClick={() => onTopicClick(topic)}
          />
        ))}
      </RotatingGroup>

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={radius * 1.5}
        maxDistance={radius * 5}
        autoRotate={false}
        dampingFactor={0.1}
        enableDamping
      />
    </>
  );
}

export default function KnowledgeSphere(props: KnowledgeSphereProps) {
  return (
    <div className="w-full h-full">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 50 }}
        style={{ background: "transparent" }}
        gl={{ antialias: true, alpha: true }}
      >
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
