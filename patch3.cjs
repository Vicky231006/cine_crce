const fs = require('fs');

const file = '/home/exodus/random_codes/cine_crce_2/src/App.jsx';
let src = fs.readFileSync(file, 'utf8');

// ── FIX 1: Move camera group further left and up
src = src.replace(
    `<group ref={groupRef} position={[-1.6, 1.0, 0]}>`,
    `<group ref={groupRef} position={[-3.0, 1.4, 0]}>`
);

// ── FIX 2: Adjust Three.js viewport camera to look slightly right so model is left-aligned
src = src.replace(
    `camera={{ position: [-0.2, 0.5, 7.5], fov: 44 }}`,
    `camera={{ position: [1.2, 0.6, 7.5], fov: 44 }}`
);

// ── FIX 3: IntersectionObserver threshold — lower to 0.3 so zoom:1.15 doesn't break it
// Also use rootMargin to account for the 28px ticker
src = src.replace(
    `{ threshold: 0.5 }`,
    `{ threshold: 0.3, rootMargin: '-28px 0px 0px 0px' }`
);

// ── FIX 4: Prizes section — always render content, only animate scale/opacity on enter
// Remove the conditional opacity/scale on the content wrapper so it doesn't look empty
src = src.replace(
    `      <div style={{\n        opacity: visible ? 1 : 0,\n        transform: visible ? 'scale(1)' : 'scale(0.9)',\n        transition: 'opacity 0.8s ease-out, transform 0.8s ease-out',\n        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px',\n        position: 'relative', zIndex: 12,\n      }}>`,
    `      <div style={{\n        opacity: 1,\n        transform: visible ? 'scale(1)' : 'scale(0.95)',\n        transition: 'transform 0.8s ease-out',\n        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px',\n        position: 'relative', zIndex: 12,\n      }}>`
);

// ── FIX 5: Judging section — always render aperture content (animated draw on enter is fine)
// The judging section doesn't have visibility issues but confirm section label shows

fs.writeFileSync(file, src, 'utf8');
console.log('Done. Lines:', src.split('\n').length);
