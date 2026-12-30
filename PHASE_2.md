# Phase 2 — Physical simulation roadmap

## Starting point

Phase 1 is complete at V3. Preserve this checkpoint before making changes. The project currently renders a stylized spherical void, thirteen nominal 2D accretion sheets in the GPU renderer, a CPU particle approximation, a camera-facing annulus, and a shared starfield. The camera and visual controls are interactive. The rotation law, ring emission and brightness distribution are artistic approximations; no dynamical or relativistic equations have been implemented.

## Suggested sequence

1. **Separate the rendering and simulation model**
   - Keep the current aesthetic and default controls intact.
   - Extract a shared physics module (for example, physics.js) with a clear state interface: mass, position, velocity, time, and particle properties.
   - Use consistent units, ideally dimensionless geometrized units (G = c = 1), and document how to convert display values to SI units.
   - Keep rendering quality, time scaling, and physics parameters independent. Provide a visual-only mode for regression tests.

2. **Implement gravitational particle motion**
   - Start with a Newtonian circular orbit benchmark, v = sqrt(GM/r), for radii well outside the gravitational radius.
   - Implement a fixed-timestep or carefully controlled adaptive integrator; test energy and angular-momentum conservation in the conservative regime.
   - Add controlled inward drift/absorption, emission and respawning only after orbit tests work. Avoid describing an arbitrary sink or drift as a validated model of viscosity.
   - Introduce the Schwarzschild radius r_s = 2GM/c² as a physical scale. Newtonian motion is not valid near the horizon; treat this stage as an educational approximation.

3. **Introduce relativistic light bending**
   - Start with a non-rotating Schwarzschild model. Implement photon ray integration or a validated precomputed mapping of photon trajectories.
   - Calculate the apparent shadow and secondary/strong lensing images; distinguish the event horizon from the apparent shadow.
   - Gradually replace the fixed camera-facing annulus with physically derived emission from the same disk.
   - Validate against known limits: for Schwarzschild, the photon sphere is at 3GM/c², the innermost stable circular orbit at 6GM/c², and the distant-observer shadow impact radius is sqrt(27) GM/c².
   - Keep the original V3 artistic ring as a switchable comparison mode.

4. **Visual relativity and matter emission**
   - Add gravitational redshift and Doppler beaming using a documented emission model.
   - Convert mass and radius parameters into meaningful physical readouts, while preserving the pixelated art direction.
   - Distinguish a stylized thermal color gradient from a physical spectral calculation.
   - Consider spinning (Kerr) black holes only after the non-rotating model is stable and tested.

5. **Performance and verification**
   - Preserve the CPU fallback and add quality settings if required.
   - Compare GPU and CPU projections, silhouette occlusion, layer visibility and starfield balance.
   - Test edge-on, top-down, oblique, resized, fullscreen, and zoomed-in views. Verify pause/reset and keyboard navigation.
   - Record frame rate, numerical tolerances and assumptions. Avoid claiming physical accuracy before the physics is validated.

## Next concrete task

Create a physics module and a small orbital-motion test harness without altering the V3 visuals. Once the simple orbit benchmark is working, connect it to a small subset of the disk particles, then scale up. Use version control to preserve the original phase-1 release.
