const fs = require('fs');

const src = fs.readFileSync('/home/exodus/random_codes/cine_crce_2/src/App.jsx', 'utf8');

// Find start and end of CinemaCamera + HeroThreeScene block
const startMarker = '// \u2500\u2500 3D Cinema Camera on Tripod';
const endMarker = '// \u2500\u2500 Global background canvas';

const startIdx = src.indexOf(startMarker);
const endIdx = src.indexOf(endMarker);

if (startIdx === -1 || endIdx === -1) {
    console.error('Markers not found!', startIdx, endIdx);
    process.exit(1);
}

const newBlock = `// \u2500\u2500 3D Cinema Camera on Tripod (fixed geometry)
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

`;

const result = src.slice(0, startIdx) + newBlock + src.slice(endIdx);
fs.writeFileSync('/home/exodus/random_codes/cine_crce_2/src/App.jsx', result, 'utf8');
console.log('Done. New length:', result.length, 'lines:', result.split('\n').length);
