#!/usr/bin/env python3
import re

with open('App.jsx', 'r', encoding='utf-8') as f:
    content = f.read()

# ── NEW CINEMA CAMERA + HERO SCENE block ──────────────────────────────────────
NEW_CAMERA_BLOCK = '''// ── 3D Cinema Camera on Tripod (classic Hollywood style)
function CinemaCamera({ hovered }) {
  const groupRef = useRef()

  useFrame(() => {
    if (!groupRef.current) return
    groupRef.current.rotation.y += (hovered ? 0.014 : 0.004)
    groupRef.current.position.y = Math.sin(Date.now() * 0.0008) * 0.06
  })

  const bodyMat   = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.45, metalness: 0.7 })
  const goldMat   = new THREE.MeshStandardMaterial({ color: 0xE8B84B, roughness: 0.12, metalness: 0.97 })
  const darkMat   = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.7, metalness: 0.3 })
  const glassMat  = new THREE.MeshStandardMaterial({ color: 0x2255aa, roughness: 0.0, metalness: 0.9, transparent: true, opacity: 0.8 })
  const silverMat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.3, metalness: 0.9 })
  const tripodMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.55, metalness: 0.6 })

  return (
    <group ref={groupRef} position={[-1.8, 0.2, 0]}>

      {/* ── MAIN CAMERA BODY */}
      <mesh material={bodyMat} position={[0, 0.4, 0]}>
        <boxGeometry args={[1.8, 1.1, 1.3]} />
      </mesh>

      {/* ── FILM MAGAZINE LEFT (big reel on top left) */}
      <mesh material={darkMat} position={[-0.5, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.4, 0.4, 0.3, 32]} />
      </mesh>
      <mesh material={goldMat} position={[-0.5, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.028, 8, 24]} />
      </mesh>
      <mesh material={silverMat} position={[-0.5, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.32, 12]} />
      </mesh>

      {/* ── FILM MAGAZINE RIGHT (big reel on top right) */}
      <mesh material={darkMat} position={[0.5, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.4, 0.4, 0.3, 32]} />
      </mesh>
      <mesh material={goldMat} position={[0.5, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.028, 8, 24]} />
      </mesh>
      <mesh material={silverMat} position={[0.5, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.32, 12]} />
      </mesh>

      {/* ── TOP HANDLE */}
      <mesh material={silverMat} position={[0, 1.02, 0.25]}>
        <boxGeometry args={[0.14, 0.18, 0.6]} />
      </mesh>

      {/* ── LENS BARREL (main) */}
      <mesh material={bodyMat} position={[0, 0.4, 0.88]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.27, 0.34, 0.5, 32]} />
      </mesh>
      {/* Lens snout */}
      <mesh material={darkMat} position={[0, 0.4, 1.22]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.17, 0.27, 0.22, 32]} />
      </mesh>
      {/* Lens glass front */}
      <mesh material={glassMat} position={[0, 0.4, 1.35]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 32]} />
      </mesh>
      {/* Gold focus ring */}
      <mesh material={goldMat} position={[0, 0.4, 0.84]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.31, 0.03, 12, 32]} />
      </mesh>

      {/* ── MATTE BOX (hood around lens) */}
      <mesh material={bodyMat} position={[0, 0.47, 1.62]}>
        <boxGeometry args={[0.78, 0.56, 0.26]} />
      </mesh>
      {/* top barn door flap */}
      <mesh material={darkMat} position={[0, 0.79, 1.76]} rotation={[-0.38, 0, 0]}>
        <boxGeometry args={[0.76, 0.03, 0.3]} />
      </mesh>
      {/* bottom barn door flap */}
      <mesh material={darkMat} position={[0, 0.14, 1.76]} rotation={[0.38, 0, 0]}>
        <boxGeometry args={[0.76, 0.03, 0.3]} />
      </mesh>

      {/* ── VIEWFINDER EYEPIECE (right side protruding) */}
      <mesh material={darkMat} position={[1.02, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.11, 0.6, 16]} />
      </mesh>
      <mesh material={goldMat} position={[1.38, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.085, 0.02, 8, 16]} />
      </mesh>

      {/* ── FOLLOW FOCUS WHEEL (left side) */}
      <mesh material={goldMat} position={[-1.04, 0.42, 0.42]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.13, 0.13, 0.06, 20]} />
      </mesh>
      <mesh material={darkMat} position={[-1.12, 0.42, 0.42]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.04, 6]} />
      </mesh>

      {/* ── TRIPOD HEAD (pan plate) */}
      <mesh material={silverMat} position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.24, 0.3, 0.22, 16]} />
      </mesh>
      <mesh material={darkMat} position={[0, -0.36, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 0.1, 16]} />
      </mesh>

      {/* ── TRIPOD LEGS */}
      <mesh material={tripodMat} position={[-0.48, -1.35, 0.56]} rotation={[0.44, 0, -0.4]}>
        <cylinderGeometry args={[0.038, 0.028, 1.9, 8]} />
      </mesh>
      <mesh material={tripodMat} position={[0.48, -1.35, 0.56]} rotation={[0.44, 0, 0.4]}>
        <cylinderGeometry args={[0.038, 0.028, 1.9, 8]} />
      </mesh>
      <mesh material={tripodMat} position={[0, -1.35, -0.66]} rotation={[-0.47, 0, 0]}>
        <cylinderGeometry args={[0.038, 0.028, 1.9, 8]} />
      </mesh>

      {/* ── SPREADER BARS (connecting legs) */}
      <mesh material={silverMat} position={[-0.24, -1.12, 0.3]} rotation={[0, 0.7, 0]}>
        <boxGeometry args={[0.5, 0.022, 0.022]} />
      </mesh>
      <mesh material={silverMat} position={[0.24, -1.12, 0.3]} rotation={[0, -0.7, 0]}>
        <boxGeometry args={[0.5, 0.022, 0.022]} />
      </mesh>
      <mesh material={silverMat} position={[0, -1.12, -0.32]}>
        <boxGeometry args={[0.022, 0.022, 0.5]} />
      </mesh>

      {/* ── RUBBER FEET */}
      <mesh material={darkMat} position={[-0.88, -2.22, 1.02]}>
        <sphereGeometry args={[0.06, 8, 8]} />
      </mesh>
      <mesh material={darkMat} position={[0.88, -2.22, 1.02]}>
        <sphereGeometry args={[0.06, 8, 8]} />
      </mesh>
      <mesh material={darkMat} position={[0, -2.22, -1.18]}>
        <sphereGeometry args={[0.06, 8, 8]} />
      </mesh>
    </group>
  )
}

function HeroThreeScene({ scrollProgress }) {
  const [hovered, setHovered] = useState(false)

  const handleClick = () => {
    window.open('https://cine-crce.vercel.app/', '_blank', 'noopener,noreferrer')
  }

  return (
    <Canvas
      camera={{ position: [0.4, 0.3, 7], fov: 46 }}
      style={{ background: 'transparent' }}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={0.7} color={0xffffff} />
      <directionalLight position={[6, 6, 5]} intensity={1.8} color={0xE8B84B} castShadow />
      <directionalLight position={[-4, 3, 5]} intensity={1.2} color={0xffffff} />
      <directionalLight position={[0, -2, 4]} intensity={0.5} color={0x4A8FE8} />
      <pointLight position={[2, 4, 3]} intensity={1.5} color={0xE8B84B} />
      <pointLight position={[-2, 1, 3]} intensity={1.0} color={0xffffff} />
      <group
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        onClick={handleClick}
      >
        <CinemaCamera hovered={hovered} />
      </group>
    </Canvas>
  )
}
'''

# Replace old camera function block
pattern = r'// \u2500\u2500 3D Film Camera model.*?(?=// \u2500\u2500 Global background canvas)'
content = re.sub(pattern, NEW_CAMERA_BLOCK + '\n', content, flags=re.DOTALL)

# Remove film perf bar div from App JSX
# Remove the perf bar element: <div className="film-perf-bar" ...> ... </div>
content = re.sub(
    r'\s*\{/\* Film Perforation Bar.*?\*\/\}\s*<div className="film-perf-bar"[^>]*>.*?</div>\s*',
    '\n      ',
    content,
    flags=re.DOTALL
)

with open('App.jsx', 'w', encoding='utf-8') as f:
    f.write(content)

print('Done! Lines:', content.count('\\n'))
