import { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Points, PointMaterial } from '@react-three/drei'
import * as THREE from 'three'
import './index.css'

// ── Simplex / FBM noise (manual, no external lib needed)
function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10) }
function lerp(a, b, t) { return a + t * (b - a) }
function grad(hash, x, y) {
  const h = hash & 15
  const u = h < 8 ? x : y
  const v = h < 4 ? y : h === 12 || h === 14 ? x : 0
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v)
}
const p = new Uint8Array(512)
for (let i = 0; i < 256; i++) p[i] = i
for (let i = 255; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [p[i], p[j]] = [p[j], p[i]]
}
for (let i = 0; i < 256; i++) p[256 + i] = p[i]

function noise2D(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255
  x -= Math.floor(x); y -= Math.floor(y)
  const u = fade(x), v = fade(y)
  const a = p[X] + Y, aa = p[a], ab = p[a + 1]
  const b = p[X + 1] + Y, ba = p[b], bb = p[b + 1]
  return lerp(
    lerp(grad(p[aa], x, y), grad(p[ba], x - 1, y), u),
    lerp(grad(p[ab], x, y - 1), grad(p[bb], x - 1, y - 1), u), v
  )
}

function fbm(x, y, octaves = 4) {
  let value = 0, amplitude = 0.5, frequency = 1
  for (let i = 0; i < octaves; i++) {
    value += amplitude * noise2D(x * frequency, y * frequency)
    amplitude *= 0.5; frequency *= 2
  }
  return value
}

// ── Hook: scroll tracking
function useScrollSnap(sectionCount) {
  const [currentSection, setCurrentSection] = useState(0)
  const [scrollProgress, setScrollProgress] = useState(0)
  const sectionRefs = useRef([])

  useEffect(() => {
    const observers = []
    sectionRefs.current.forEach((el, idx) => {
      if (!el) return
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setCurrentSection(idx) },
        { threshold: 0.5 }
      )
      obs.observe(el)
      observers.push(obs)
    })

    const handleScroll = () => {
      const scrollContainer = document.documentElement
      const total = scrollContainer.scrollHeight - scrollContainer.clientHeight
      setScrollProgress(total > 0 ? scrollContainer.scrollTop / total : 0)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      observers.forEach(o => o.disconnect())
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const scrollToSection = useCallback((idx) => {
    sectionRefs.current[idx]?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  return { currentSection, scrollProgress, sectionRefs, scrollToSection }
}

// ── Particle system (Three.js)
const PARTICLE_COUNT = 2000
const COLORS_HEX = [0x1B3A6B, 0xE8B84B, 0x2D5BA3]

function ParticleField({ scrollProgress }) {
  const pointsRef = useRef()
  const timeRef = useRef(0)

  // Build geometry
  const [positions, colors, velocities, noisePosX, noisePosY] = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3)
    const col = new Float32Array(PARTICLE_COUNT * 3)
    const vel = new Float32Array(PARTICLE_COUNT * 2) // vx, vy per particle
    const nx = new Float32Array(PARTICLE_COUNT)
    const ny = new Float32Array(PARTICLE_COUNT)

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 20
      pos[i * 3 + 1] = (Math.random() - 0.5) * 12
      pos[i * 3 + 2] = (Math.random() - 0.5) * 5

      const c = new THREE.Color(COLORS_HEX[Math.floor(Math.random() * COLORS_HEX.length)])
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b

      vel[i * 2] = (Math.random() - 0.5) * 0.01
      vel[i * 2 + 1] = (Math.random() - 0.5) * 0.01

      nx[i] = Math.random() * 100
      ny[i] = Math.random() * 100
    }
    return [pos, col, vel, nx, ny]
  }, [])

  useFrame((_, delta) => {
    if (!pointsRef.current) return
    timeRef.current += delta * 0.3 * (1 - scrollProgress * 0.7)
    const t = timeRef.current
    const density = 1 - scrollProgress * 0.6  // thin out at end
    const posAttr = pointsRef.current.geometry.attributes.position
    const activeCount = Math.floor(PARTICLE_COUNT * density)

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i > activeCount) {
        // push off-screen
        posAttr.array[i * 3] = 999
        posAttr.array[i * 3 + 1] = 999
        continue
      }
      const nx_ = noisePosX[i] + t * 0.4
      const ny_ = noisePosY[i] + t * 0.4

      const angle = fbm(nx_, ny_) * Math.PI * 2
      const speed = 0.002 + fbm(nx_ + 5, ny_ + 5) * 0.003

      posAttr.array[i * 3] += Math.cos(angle) * speed
      posAttr.array[i * 3 + 1] += Math.sin(angle) * speed

      // Wrap around boundaries
      if (posAttr.array[i * 3] > 11) posAttr.array[i * 3] = -11
      if (posAttr.array[i * 3] < -11) posAttr.array[i * 3] = 11
      if (posAttr.array[i * 3 + 1] > 7) posAttr.array[i * 3 + 1] = -7
      if (posAttr.array[i * 3 + 1] < -7) posAttr.array[i * 3 + 1] = 7
    }
    posAttr.needsUpdate = true

    // Subtle Y-axis drift based on scroll
    pointsRef.current.rotation.y = scrollProgress * Math.PI * 0.15
  })

  return (
    <Points ref={pointsRef} positions={positions} colors={colors}>
      <PointMaterial
        size={0.06}
        vertexColors
        transparent
        opacity={0.85}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </Points>
  )
}

// ── 3D Cinema Camera on Tripod (fixed geometry)
// Helper: builds a leg from joint (top) to foot (bottom) using a tilted cylinder
function TripodLeg({ from, to, mat }) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.sqrt(dx*dx + dy*dy + dz*dz);
  const mx = (from[0]+to[0])/2;
  const my = (from[1]+to[1])/2;
  const mz = (from[2]+to[2])/2;
  // Euler to align Y-axis cylinder with the leg direction
  const angleZ = -Math.atan2(dx, dy);
  const angleX =  Math.atan2(dz, Math.sqrt(dx*dx + dy*dy));
  return (
    <mesh material={mat} position={[mx, my, mz]} rotation={[angleX, 0, angleZ]}>
      <cylinderGeometry args={[0.04, 0.035, len, 8]} />
    </mesh>
  );
}

function CinemaCamera({ hovered }) {
  const groupRef = useRef();

  useFrame(() => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += hovered ? 0.012 : 0.004;
    groupRef.current.position.y = Math.sin(Date.now() * 0.0009) * 0.05;
  });

  const bodyMat   = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.45, metalness: 0.65 });
  const goldMat   = new THREE.MeshStandardMaterial({ color: 0xE8B84B, roughness: 0.12, metalness: 0.98 });
  const darkMat   = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.7,  metalness: 0.3  });
  const glassMat  = new THREE.MeshStandardMaterial({ color: 0x2255bb, roughness: 0.0,  metalness: 0.9, transparent: true, opacity: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3,  metalness: 0.9  });

  // Tripod joint is at world y = -0.72 (below the camera column base)
  const jx = 0, jy = -0.72, jz = 0;
  // Three foot positions on the ground
  const footFL = [-1.0, -2.6,  1.1];  // front-left
  const footFR = [ 1.0, -2.6,  1.1];  // front-right
  const footBK = [ 0.0, -2.6, -1.3];  // back

  return (
    <group ref={groupRef} position={[-1.6, 1.0, 0]}>

      {/* ── CAMERA BODY */}
      <mesh material={bodyMat} position={[0, 0, 0]}>
        <boxGeometry args={[1.8, 1.1, 1.3]} />
      </mesh>

      {/* ── FILM MAGAZINE LEFT */}
      <mesh material={darkMat} position={[-0.5, 0.95, 0]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.28, 32]} />
      </mesh>
      {/* reel ring */}
      <mesh material={goldMat} position={[-0.5, 0.95, 0]} rotation={[Math.PI/2, 0, 0]}>
        <torusGeometry args={[0.26, 0.028, 8, 28]} />
      </mesh>
      {/* axle */}
      <mesh material={silverMat} position={[-0.5, 0.95, 0]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.3, 12]} />
      </mesh>

      {/* ── FILM MAGAZINE RIGHT */}
      <mesh material={darkMat} position={[0.5, 0.95, 0]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.28, 32]} />
      </mesh>
      <mesh material={goldMat} position={[0.5, 0.95, 0]} rotation={[Math.PI/2, 0, 0]}>
        <torusGeometry args={[0.26, 0.028, 8, 28]} />
      </mesh>
      <mesh material={silverMat} position={[0.5, 0.95, 0]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.3, 12]} />
      </mesh>

      {/* ── LENS BARREL */}
      <mesh material={bodyMat} position={[0, 0, 0.85]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[0.26, 0.32, 0.5, 32]} />
      </mesh>
      {/* lens snout */}
      <mesh material={darkMat} position={[0, 0, 1.17]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.25, 0.22, 32]} />
      </mesh>
      {/* glass */}
      <mesh material={glassMat} position={[0, 0, 1.30]} rotation={[Math.PI/2, 0, 0]}>
        <circleGeometry args={[0.15, 32]} />
      </mesh>
      {/* gold focus ring */}
      <mesh material={goldMat} position={[0, 0, 0.82]} rotation={[Math.PI/2, 0, 0]}>
        <torusGeometry args={[0.30, 0.032, 12, 32]} />
      </mesh>

      {/* ── MATTE BOX */}
      <mesh material={bodyMat} position={[0, 0.06, 1.56]}>
        <boxGeometry args={[0.74, 0.52, 0.24]} />
      </mesh>
      {/* top flap */}
      <mesh material={darkMat} position={[0, 0.36, 1.70]} rotation={[-0.38, 0, 0]}>
        <boxGeometry args={[0.72, 0.028, 0.28]} />
      </mesh>
      {/* bottom flap */}
      <mesh material={darkMat} position={[0, -0.24, 1.70]} rotation={[0.38, 0, 0]}>
        <boxGeometry args={[0.72, 0.028, 0.28]} />
      </mesh>

      {/* ── VIEWFINDER EYEPIECE (left side protruding back) */}
      <mesh material={darkMat} position={[1.02, 0.28, -0.2]} rotation={[0, 0, Math.PI/2]}>
        <cylinderGeometry args={[0.07, 0.11, 0.58, 16]} />
      </mesh>
      <mesh material={goldMat} position={[1.38, 0.28, -0.2]} rotation={[0, 0, Math.PI/2]}>
        <torusGeometry args={[0.08, 0.02, 8, 16]} />
      </mesh>

      {/* ── FOLLOW FOCUS WHEEL (right side) */}
      <mesh material={goldMat} position={[-1.04, 0.05, 0.38]} rotation={[0, 0, Math.PI/2]}>
        <cylinderGeometry args={[0.13, 0.13, 0.06, 20]} />
      </mesh>
      <mesh material={darkMat} position={[-1.12, 0.05, 0.38]} rotation={[0, 0, Math.PI/2]}>
        <cylinderGeometry args={[0.10, 0.10, 0.04, 6]} />
      </mesh>

      {/* ── TOP HANDLE */}
      <mesh material={silverMat} position={[0, 0.65, 0.2]}>
        <boxGeometry args={[0.13, 0.16, 0.55]} />
      </mesh>

      {/* ── VERTICAL COLUMN (body → tripod head) */}
      <mesh material={silverMat} position={[0, -0.72, 0]}>
        <cylinderGeometry args={[0.28, 0.22, 1.16, 16]} />
      </mesh>
      {/* tripod pan head */}
      <mesh material={darkMat} position={[0, -1.14, 0]}>
        <cylinderGeometry args={[0.22, 0.26, 0.18, 16]} />
      </mesh>
      {/* gold accent ring on head */}
      <mesh material={goldMat} position={[0, -1.22, 0]}>
        <torusGeometry args={[0.24, 0.025, 8, 24]} />
      </mesh>

      {/* ── TRIPOD LEGS (from joint to feet, using TripodLeg helper) */}
      <TripodLeg from={[jx, jy, jz]} to={footFL} mat={bodyMat} />
      <TripodLeg from={[jx, jy, jz]} to={footFR} mat={bodyMat} />
      <TripodLeg from={[jx, jy, jz]} to={footBK} mat={bodyMat} />

      {/* ── SPREADER (horizontal crossmember connecting the legs, mid-height) */}
      {(() => {
        const sy = -1.8; // spreader y level
        const t = (sy - jy) / (footFL[1] - jy);
        // interpolate each leg at the spreader level
        const pFL = [jx + t*(footFL[0]-jx), sy, jz + t*(footFL[2]-jz)];
        const pFR = [jx + t*(footFR[0]-jx), sy, jz + t*(footFR[2]-jz)];
        const pBK = [jx + t*(footBK[0]-jx), sy, jz + t*(footBK[2]-jz)];
        return (
          <>
            <TripodLeg from={pFL} to={pFR} mat={silverMat} />
            <TripodLeg from={pFL} to={pBK} mat={silverMat} />
            <TripodLeg from={pFR} to={pBK} mat={silverMat} />
          </>
        );
      })()}

      {/* ── RUBBER FEET */}
      {[footFL, footFR, footBK].map((f, i) => (
        <mesh key={i} material={darkMat} position={f}>
          <sphereGeometry args={[0.07, 8, 8]} />
        </mesh>
      ))}
    </group>
  );
}

function HeroThreeScene({ scrollProgress }) {
  const [hovered, setHovered] = useState(false);

  const handleClick = () => {
    window.open('https://cine-crce.vercel.app/', '_blank', 'noopener,noreferrer');
  };

  return (
    <Canvas
      camera={{ position: [-0.2, 0.5, 7.5], fov: 44 }}
      style={{ background: 'transparent' }}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={0.65} color={0xffffff} />
      <directionalLight position={[5, 8, 6]}  intensity={1.8} color={0xE8B84B} />
      <directionalLight position={[-3, 4, 6]}  intensity={1.1} color={0xffffff} />
      <directionalLight position={[0, -2, 5]}  intensity={0.5} color={0x4A8FE8} />
      <pointLight position={[3, 5, 4]}  intensity={1.4} color={0xE8B84B} />
      <pointLight position={[-1, 2, 4]} intensity={0.9} color={0xffffff} />
      <group
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        onClick={handleClick}
      >
        <CinemaCamera hovered={hovered} />
      </group>
    </Canvas>
  );
}

// ── Global background canvas (particles only, fixed)
function GlobalParticleCanvas({ scrollProgress }) {
  return (
    <Canvas
      className="three-canvas"
      camera={{ position: [0, 0, 8], fov: 75 }}
      gl={{ alpha: true, antialias: false }}
      style={{ position: 'fixed', inset: 0, zIndex: 2, pointerEvents: 'none' }}
    >
      <ParticleField scrollProgress={scrollProgress} />
    </Canvas>
  )
}

// ── Aperture circle component (SVG)
function ApertureCircle({ num, name, pts, animated }) {
  const radius = 40
  const circ = 2 * Math.PI * radius
  const ratio = pts / 200  // out of 200 total
  const dashArray = `${circ * ratio} ${circ * (1 - ratio)}`

  return (
    <div className="criterion-item">
      <div className="criterion-circle">
        <svg viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r={radius} stroke="#1B3A6B" strokeWidth="6" />
          <circle
            cx="50" cy="50" r={radius}
            stroke="#E8B84B" strokeWidth="4"
            strokeDasharray={dashArray}
            strokeLinecap="butt"
            style={{
              strokeDashoffset: animated ? 0 : circ,
              transition: `stroke-dashoffset 1s ${num * 0.08}s ease-out`,
            }}
          />
        </svg>
        <div className="criterion-number">{String(num).padStart(2, '0')}</div>
      </div>
      <div className="criterion-name">{name}</div>
      <div className="criterion-pts">{pts} pts</div>
    </div>
  )
}

// ── Animated clapperboard SVG
function Clapperboard({ animated }) {
  return (
    <svg width="280" height="260" viewBox="0 0 280 260" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Body */}
      <rect x="20" y="90" width="240" height="160" rx="2" fill="#0A1628" stroke="#2D5BA3" strokeWidth="1.5" />
      {/* Body stripes */}
      {[0, 1, 2, 3, 4, 5].map(i => (
        <rect key={i} x="20" y={100 + i * 26} width="240" height="2" fill="#1B3A6B" opacity="0.4" />
      ))}
      <text x="140" y="150" fill="#F5ECD7" fontFamily="'DM Mono'" fontSize="12" textAnchor="middle" letterSpacing="2">SUBMISSION</text>
      <text x="140" y="170" fill="#E8B84B" fontFamily="'Bebas Neue'" fontSize="14" textAnchor="middle" letterSpacing="3">CRCE 2026</text>
      <text x="140" y="190" fill="#B8A882" fontFamily="'DM Mono'" fontSize="11" textAnchor="middle">TAKE 01</text>
      {/* Bottom board */}
      <rect x="20" y="60" width="240" height="35" rx="2" fill="#060C18" stroke="#E8B84B" strokeWidth="1.5" />
      {/* Stripes on bottom board */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
        <rect key={i} x={20 + i * 30} y="60" width="15" height="35" fill="#E8B84B" opacity="0.7" />
      ))}
      {/* Top board (animated) */}
      <g style={{
        transformOrigin: '20px 60px',
        transform: animated ? 'rotateX(0deg)' : 'rotateX(-40deg)',
        transition: 'transform 0.4s cubic-bezier(0.7, 0, 0.3, 1)',
      }}>
        <rect x="20" y="20" width="240" height="42" rx="2" fill="#060C18" stroke="#E8B84B" strokeWidth="1.5" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
          <rect key={i} x={20 + i * 30} y="20" width="15" height="42" fill="#E8B84B" opacity="0.7" />
        ))}
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
          <rect key={i} x={35 + i * 30} y="20" width="15" height="42" fill="#0A1628" opacity="0.9" />
        ))}
      </g>
      {/* Hinge */}
      <circle cx="20" cy="60" r="5" fill="#E8B84B" />
      <circle cx="260" cy="60" r="5" fill="#E8B84B" />
    </svg>
  )
}

// ── Confetti pieces
function Confetti() {
  const pieces = useMemo(() => {
    return Array.from({ length: 25 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 3}s`,
      duration: `${2.5 + Math.random() * 2}s`,
      color: i % 3 === 0 ? '#E8B84B' : i % 3 === 1 ? '#1B3A6B' : '#2D5BA3',
      width: `${4 + Math.random() * 4}px`,
    }))
  }, [])

  return (
    <div className="confetti-wrap" aria-hidden="true">
      {pieces.map(p => (
        <div
          key={p.id}
          className="confetti-piece"
          style={{
            left: p.left,
            background: p.color,
            width: p.width,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  )
}

// ── Custom cursor
function CustomCursor() {
  const cursorRef = useRef()
  const [hovering, setHovering] = useState(false)

  useEffect(() => {
    const move = (e) => {
      if (cursorRef.current) {
        cursorRef.current.style.left = e.clientX + 'px'
        cursorRef.current.style.top = e.clientY + 'px'
      }
    }
    const over = (e) => {
      if (e.target.matches('a, button, [role="button"], .section-dot')) {
        setHovering(true)
      } else {
        setHovering(false)
      }
    }
    window.addEventListener('mousemove', move, { passive: true })
    window.addEventListener('mouseover', over, { passive: true })
    return () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseover', over)
    }
  }, [])

  const size = hovering ? 28 : 12

  return (
    <div ref={cursorRef} className="custom-cursor" aria-hidden="true">
      <svg
        width={size + 20}
        height={size + 20}
        viewBox={`0 0 ${size + 20} ${size + 20}`}
        style={{ overflow: 'visible', transition: 'width 0.2s, height 0.2s' }}
      >
        {/* Circle */}
        <circle
          cx={(size + 20) / 2}
          cy={(size + 20) / 2}
          r={size / 2}
          fill="none"
          stroke="#E8B84B"
          strokeWidth={hovering ? 2 : 1.5}
          style={{ transition: 'r 0.2s, stroke-width 0.2s' }}
        />
        {/* Crosshair lines */}
        <line x1={(size + 20) / 2 - 12} y1={(size + 20) / 2} x2={(size + 20) / 2 - size / 2 - 2} y2={(size + 20) / 2} stroke="#E8B84B" strokeWidth="1" />
        <line x1={(size + 20) / 2 + 12} y1={(size + 20) / 2} x2={(size + 20) / 2 + size / 2 + 2} y2={(size + 20) / 2} stroke="#E8B84B" strokeWidth="1" />
        <line x1={(size + 20) / 2} y1={(size + 20) / 2 - 12} x2={(size + 20) / 2} y2={(size + 20) / 2 - size / 2 - 2} stroke="#E8B84B" strokeWidth="1" />
        <line x1={(size + 20) / 2} y1={(size + 20) / 2 + 12} x2={(size + 20) / 2} y2={(size + 20) / 2 + size / 2 + 2} stroke="#E8B84B" strokeWidth="1" />
      </svg>
    </div>
  )
}

// ─────────────────────────────────────────────
// SECTION COMPONENTS
// ─────────────────────────────────────────────

function HeroSection({ sectionRef, scrollProgress }) {
  return (
    <section ref={sectionRef} className="scroll-section hero-section" id="section-0">
      {/* Hero-local 3D scene (camera model) */}
      <div className="hero-camera-space" style={{
        position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'auto'
      }}>
        <HeroThreeScene scrollProgress={scrollProgress} />
      </div>

      <div className="hero-content">
        <div style={{ flex: 1 }} /> {/* Space for 3D camera */}
        <div className="hero-text">
          <div className="hero-cine">CINE</div>
          <div className="hero-crce">CRCE</div>
          <div className="hero-year">2026</div>
          <div className="hero-tagline">75 Hours. One Theme. Infinite Stories.</div>
          <a
            href="https://cine-crce.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="hero-cta"
          >
            Register Now — INR 450
          </a>
        </div>
      </div>

      <div className="scroll-prompt">
        <span className="scroll-text">Scroll to Enter</span>
        <div className="scroll-chevrons">
          <div className="chevron" />
          <div className="chevron" />
          <div className="chevron" />
        </div>
      </div>
    </section>
  )
}

function AboutSection({ sectionRef }) {
  return (
    <section ref={sectionRef} className="scroll-section about-section" id="section-1">
      <div className="about-content">
        <div>
          <div className="about-painting-card">
            <div className="about-painting-inner" />
            <div className="painting-caption">Theme: Waves of Change</div>
          </div>
        </div>
        <div className="about-text">
          <div className="section-label">About the Festival</div>
          <h2 className="about-heading">National. 75-Hour. Cinematic.</h2>
          <p className="about-body">
            CineCRCE 2026 is a national-level 75-hour short film competition that
            challenges students across India to push the limits of their creativity
            and craft. Within a strictly defined 75-hour window, participants must
            conceptualise, script, shoot, edit, and submit a complete short film
            from scratch.
          </p>
          <div className="stat-pills">
            {[
              { num: '75 HRS', label: 'Competition Window' },
              { num: 'INR 60,000+', label: 'Prize Pool' },
              { num: '200 PTS', label: 'Total Score' },
              { num: 'CRCE Mumbai', label: 'Hosted At' },
            ].map(s => (
              <div key={s.num} className="stat-pill">
                <div className="stat-number">{s.num}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function FormatSection({ sectionRef }) {
  const frames = [
    { date: 'FRI 10 APR · 8:59 PM', title: 'Theme Reveal', sub: 'Creative window opens' },
    { date: '10–13 APR · 75 HRS', title: 'Filmmaking Window', sub: 'Script. Shoot. Edit.' },
    { date: 'SUN 13 APR · 11:59 PM', title: 'Submission Deadline', sub: 'YouTube Unlisted' },
    { date: 'THU 16 APR', title: 'Screening & Results', sub: 'Scores revealed live' },
  ]

  return (
    <section ref={sectionRef} className="scroll-section format-section" id="section-2">
      <div className="section-label format-label">Event Format</div>

      <div className="film-strip">
        <div className="film-strip-inner">
          {frames.map((f, i) => (
            <div key={i} className="film-frame" style={{ animationDelay: `${i * 0.15}s` }}>
              <div className="frame-date">{f.date}</div>
              <div className="frame-title">{f.title}</div>
              <div className="frame-subtitle">{f.sub}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="film-reel-line" />

      {/* Bottom note */}
      <p style={{
        fontFamily: 'var(--font-body)', fontSize: '12px',
        color: 'var(--linen-muted)', letterSpacing: '2px', textAlign: 'center'
      }}>
        Competition: 10–13 April 2026 · Screening: 16 April 2026 · CRCE Mumbai
      </p>
    </section>
  )
}

function RegistrationSection({ sectionRef }) {
  const [fanned, setFanned] = useState(false)
  const rotations = [-4, -2, 0, 2, 4]
  const rules = [
    'Rule 01: Minimum 1 member per team',
    'Rule 02: Maximum 10 members per team',
    'Rule 03: Students only — enrolment required',
    'Rule 04: One team per participant',
    'Rule 05: Online submission only',
  ]

  return (
    <section ref={sectionRef} className="scroll-section reg-section" id="section-3">
      <div className="reg-header">
        <h2 className="reg-title">Registration</h2>
        <div className="reg-underline" />
      </div>

      <div className="polaroid-stack-wrap">
        <div
          className="polaroid-stack"
          onMouseEnter={() => setFanned(true)}
          onMouseLeave={() => setFanned(false)}
          style={{ cursor: 'none' }}
        >
          {rules.map((rule, i) => (
            <div
              key={i}
              className="polaroid-card"
              style={{
                top: fanned ? `${i * 20}px` : `${i * 4}px`,
                left: fanned ? `${(i - 2) * 60}px` : `${(i - 2) * 4}px`,
                transform: `rotate(${fanned ? rotations[i] * 1.5 : rotations[i]}deg)`,
                zIndex: 5 - i,
                transitionDelay: `${i * 0.05}s`,
              }}
            >
              {i === 0 ? (
                <>
                  <div className="polaroid-main">INR 450<br /><span style={{ fontSize: '18px' }}>per team</span></div>
                  <div className="polaroid-fee-label">Registration Fee</div>
                </>
              ) : (
                <div className="rule-item" style={{
                  color: 'var(--night-mid)', fontFamily: 'var(--font-body)',
                  fontSize: '13px', borderLeft: '3px solid var(--night-mid)',
                  padding: '8px 12px', marginTop: '8px'
                }}>
                  {rule}
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '320px' }}>
          <p style={{ fontFamily: 'var(--font-body)', fontSize: '13px', color: 'var(--linen-muted)', lineHeight: 1.8 }}>
            Hover the cards to reveal all team rules. Registration is open to student teams across India.
          </p>
          <a
            href="https://cine-crce.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="reg-cta-btn"
          >
            REGISTER NOW →
          </a>
        </div>
      </div>
    </section>
  )
}

function SubmissionSection({ sectionRef, visible }) {
  return (
    <section ref={sectionRef} className="scroll-section sub-section" id="section-4">
      <div className="clapper-container">
        <div className="section-label" style={{ marginBottom: '16px' }}>Submission Rules</div>
        <Clapperboard animated={visible} />
        <div className="clapper-label">CineCRCE 2026 · SCENE 05 · TAKE 01</div>
      </div>

      <div className="rules-container">
        <div className="rules-group">
          <span className="rules-group-label required">Required</span>
          {[
            '✦ Duration: 4–7 minutes including credits',
            '✦ Resolution: 1920×1080 minimum, horizontal only',
            '✦ Upload: YouTube Unlisted → Google Form',
            '✦ File naming: TEAMNAME_FILMTITLE',
            '✦ Intro + Credits: combined ≤ 30 seconds',
            '✦ Disclaimer: mandatory at film start',
          ].map((r, i) => <div key={i} className="rule-entry">{r}</div>)}
        </div>

        <div className="rules-group">
          <span className="rules-group-label penalties">Penalties</span>
          {[
            '✦ Late window: +4 hrs after deadline',
            '✦ Penalty: 2 pts per 10 min late (max 48 pts)',
            '✦ After 4 hrs: not accepted',
          ].map((r, i) => <div key={i} className="rule-entry">{r}</div>)}
        </div>

        <div className="rules-group">
          <span className="rules-group-label prohibited">Prohibited ×</span>
          {[
            '× Plagiarism or pre-existing footage',
            '× AI-generated clips, scenes, or scripts',
            '× Stock footage',
            '× Hate speech, communal provocation, cuss words',
          ].map((r, i) => <div key={i} className="rule-entry">{r}</div>)}
        </div>

        <div className="rules-group">
          <span className="rules-group-label permitted">Permitted ✓</span>
          {[
            '✓ Mild violence integral to the narrative',
            '✓ Sensitive dialogue used responsibly',
            '✓ Social commentary on difficult themes',
          ].map((r, i) => <div key={i} className="rule-entry">{r}</div>)}
        </div>
      </div>
    </section>
  )
}

const CRITERIA = [
  'Storytelling & Narrative',
  'Theme Interpretation',
  'Screenplay & Scene Structure',
  'Direction',
  'Cinematography',
  'Editing & Pacing',
  'Acting & Performance',
  'Sound Design',
  'Creativity & Originality',
  'Overall Impact',
]

function JudgingSection({ sectionRef, visible }) {
  return (
    <section ref={sectionRef} className="scroll-section judging-section" id="section-5">
      <h2 className="judging-title">Judging</h2>
      <div className="criteria-grid">
        {CRITERIA.map((name, i) => (
          <ApertureCircle
            key={i}
            num={i + 1}
            name={name}
            pts={20}
            animated={visible}
          />
        ))}
      </div>
      <div className="total-banner">TOTAL: 200 PTS</div>
    </section>
  )
}

function PrizesSection({ sectionRef, visible }) {
  const awards = [
    { icon: '🏆', title: 'Best Short Film', sub: 'Cash + Certificate' },
    { icon: '🎬', title: 'Best Director', sub: 'Cash + Certificate' },
    { icon: '📸', title: 'Best Cinematography', sub: 'Cash + Certificate' },
    { icon: '✂️', title: 'Best Editing', sub: 'Cash + Certificate' },
    { icon: '📝', title: 'Best Screenplay', sub: 'Cash + Certificate' },
  ]

  return (
    <section ref={sectionRef} className="scroll-section prizes-section" id="section-6">
      <div className="prizes-bg-overlay" />
      {visible && <Confetti />}

      <div style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.9)',
        transition: 'opacity 0.8s ease-out, transform 0.8s ease-out',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px',
        position: 'relative', zIndex: 12,
      }}>
        <div className="prize-pool">INR 60,000+</div>
        <div className="prize-pool-label">Prize Pool</div>
        <div className="prize-divider" />
        <div className="award-cards">
          {awards.map((a, i) => (
            <div key={i} className="award-card" style={{ transitionDelay: `${i * 0.1}s` }}>
              <div className="award-icon">{a.icon}</div>
              <div className="award-title">{a.title}</div>
              <div className="award-sub">{a.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function ContactSection({ sectionRef }) {
  const contacts = [
    { role: 'P.R. Lead', name: 'Samruddhi Kanade', phone: '+91 91373 66520' },
    { role: 'P.R. Rep', name: 'Abner Almeida', phone: '+91 77100 50829' },
    { role: 'President', name: 'Vishwaa Bhende', phone: '+91 93248 29365' },
    { role: 'President', name: 'Yugank Mahale', phone: '+91 93220 55416' },
  ]

  return (
    <section ref={sectionRef} className="scroll-section contact-section" id="section-7">
      <div>
        <h2 className="contact-title">Get in Touch</h2>
        <div style={{ width: '60px', height: '2px', background: 'var(--gold-moon)', marginTop: '8px', marginBottom: '24px' }} />
        <p className="contact-address">
          Film Society · Fr. Conceicao Rodrigues College of Engineering<br />
          Bandra (W), Mumbai — 400 050<br />
          <a href="mailto:filmsocietycrce@gmail.com" style={{ color: 'var(--gold-moon)', textDecoration: 'none' }}>
            filmsocietycrce@gmail.com
          </a>
        </p>
      </div>

      <div className="contact-cards">
        {contacts.map((c, i) => (
          <div key={i} className="contact-card">
            <div className="contact-role">{c.role}</div>
            <div className="contact-name">{c.name}</div>
            <div className="contact-phone">{c.phone}</div>
          </div>
        ))}
      </div>

      <div className="footer-strip">
        <div style={{ fontFamily: 'var(--font-accent)', fontSize: '14px', letterSpacing: '2px', color: 'var(--gold-moon)' }}>
          CRCE
        </div>
        <div className="footer-copy">
          © 2026 CineCRCE · Film Society CRCE · All rights reserved
        </div>
        <div className="footer-links">
          <a
            href="https://cine-crce.vercel.app/CineCRCE%20-%20Shortfilm%20Competition.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            Brochure PDF
          </a>
          <a
            href="https://cine-crce.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            Register
          </a>
        </div>
      </div>
    </section>
  )
}

// ─────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────
const SECTION_COUNT = 8
const TICKER_TEXT =
  'NOW PLAYING: CineCRCE 2026 · National Short Film Festival · CRCE Mumbai · INR 60,000+ Prize Pool · Registration Open · INR 450 per team · Competition: 10–13 April 2026 · Screening: 16 April · '

export default function App() {
  const { currentSection, scrollProgress, sectionRefs, scrollToSection } =
    useScrollSnap(SECTION_COUNT)

  return (
    <>
      {/* Starry Night CSS background */}
      <div className="starry-night-bg" aria-hidden="true" />

      {/* Global particle canvas (fixed, behind everything) */}
      <GlobalParticleCanvas scrollProgress={scrollProgress} />

      {/* Film grain overlay */}
      <div className="film-grain-overlay" aria-hidden="true" />

      {/* Cinema Marquee Ticker */}
      <div className="marquee-ticker" aria-hidden="true">
        <div className="marquee-content">{TICKER_TEXT.repeat(3)}</div>
      </div>
      {/* Section Indicator Dots — RIGHT */}
      <nav className="section-dots" aria-label="Section navigation">
        {Array.from({ length: SECTION_COUNT }, (_, i) => (
          <button
            key={i}
            className={`section-dot${currentSection === i ? ' active' : ''}`}
            onClick={() => scrollToSection(i)}
            aria-label={`Go to section ${i + 1}`}
          />
        ))}
      </nav>

      {/* Custom cursor */}
      <CustomCursor />

      {/* Scroll container */}
      <main style={{ position: 'relative', zIndex: 10 }}>
        <HeroSection
          sectionRef={el => (sectionRefs.current[0] = el)}
          scrollProgress={scrollProgress}
        />
        <AboutSection sectionRef={el => (sectionRefs.current[1] = el)} />
        <FormatSection sectionRef={el => (sectionRefs.current[2] = el)} />
        <RegistrationSection sectionRef={el => (sectionRefs.current[3] = el)} />
        <SubmissionSection
          sectionRef={el => (sectionRefs.current[4] = el)}
          visible={currentSection === 4}
        />
        <JudgingSection
          sectionRef={el => (sectionRefs.current[5] = el)}
          visible={currentSection === 5}
        />
        <PrizesSection
          sectionRef={el => (sectionRefs.current[6] = el)}
          visible={currentSection === 6}
        />
        <ContactSection sectionRef={el => (sectionRefs.current[7] = el)} />
      </main>
    </>
  )
}
