# LAST LANE 3D

A smooth, mobile-first **Three.js low-poly 3D zombie bridge shooter** inspired by the viral shoot-to-flip gate runner format — built **web-first** today and pre-configured for **Capacitor** Android/iOS conversion later.

## Performance Architecture
* **Offline-ready Three.js (`www/vendor/`)** — zero external CDNs, zero build step.
* **`InstancedMesh` pools** for soldiers (`34`), bullets (`260`), zombies (`170`), and chunk particles (`140`) with `frustumCulled = false`.
* **Exact 2D `(x, z)` ground-plane physics** so hitboxes never suffer 3D depth mismatch.
* **No real-time shadow maps** — warm hemisphere/sun lighting + soft ground blob shadows keep framerates smooth on budget phones.

## Run Locally
```bash
cd /home/antigravity/last-lane/www
python3 -m http.server 8091
```

## Convert to Android (Capacitor)
```bash
cd /home/antigravity/last-lane
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
## Swapping in Custom `.glb` Models Later
Place rigged `.glb` models (from Blender / Mixamo / asset packs) in `www/assets/models/` and wire their paths in [`www/js/models.js`](www/js/models.js) (`MODEL_SLOTS`). The gameplay hitboxes stay in exact 2D `(x, z)` space, so visuals upgrade independently without touching physics.

Replace `_simulateModal()` inside `www/js/ads.js` with `@capacitor-community/admob` for real rewarded ads.
