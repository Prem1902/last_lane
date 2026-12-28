// Clean plug-and-play external .glb model slot registry for LAST LANE 3D.
// Drop rigged Blender/Mixamo models into www/assets/models/ and register their URLs
// here (alongside Three.js GLTFLoader) to upgrade visuals without touching physics.

export const MODEL_SLOTS = {
  soldier: null,   // e.g. './assets/models/soldier.glb'
  shambler: null,  // e.g. './assets/models/zombie_shambler.glb'
  runner: null,    // e.g. './assets/models/zombie_runner.glb'
  brute: null,     // e.g. './assets/models/zombie_brute.glb'
  boss: null,      // e.g. './assets/models/mutant_boss.glb'
  turret: null,    // e.g. './assets/models/turret.glb'
  apc: null,       // e.g. './assets/models/apc.glb'
};

export function hasCustomModel(slotName) {
  return Boolean(MODEL_SLOTS[slotName]);
}

// Placeholder loader hook for future GLTFLoader integration.
// Returns null when no custom .glb URL is configured so procedural InstancedMesh pools run.
export async function loadCustomModel(slotName) {
  const url = MODEL_SLOTS[slotName];
  if (!url) return null;
  try {
    // Future wiring:
    // const { GLTFLoader } = await import('../vendor/GLTFLoader.js');
    // const loader = new GLTFLoader();
    // return await loader.loadAsync(url);
    return null;
  } catch (err) {
    console.warn(`[models] Failed loading ${slotName} (${url}), falling back to procedural:`, err);
    return null;
  }
}
