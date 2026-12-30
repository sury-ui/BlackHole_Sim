# Black Hole — Visual Prototype

**Phase 1 checkpoint · V3**

An interactive, browser-based black hole visual experiment. A smooth spherical void meets a thick, animated 2D pixel-art accretion disk, a camera-facing ring, and a balanced screen-space starfield.

This is a visual prototype, not yet a physically accurate black hole simulation. The name is provisional.

## Run locally

No npm installation, dependencies, API keys, or build step are required.

1. Extract the ZIP and open the extracted project folder in VS Code.
2. Open the integrated terminal in that folder.
3. Start a local HTTP server:

   Windows (Python installed):

   ```powershell
   py -m http.server 8000
   ```

   macOS/Linux (Python installed):

   ```sh
   python3 -m http.server 8000
   ```

4. Open http://localhost:8000 in a modern browser. Alternatively, use VS Code's Live Server extension if you already have it installed.
5. Stop the server with Ctrl+C.

A GPU is preferred but not mandatory: if WebGL cannot initialize, the application attempts to use the Canvas 2D CPU renderer.

## Controls

- Drag on the scene to orbit the black hole.
- Scroll to zoom; focus the canvas and use arrow keys or +/− for keyboard controls.
- Choose Perspective, Edge-on, or Top-down camera presets.
- Adjust disk thickness, radius, luminosity, rotation speed, pixel size, grain, and ring intensity.
- Choose Ember, Solar, or Ion colors.
- Toggle the sphere, disk, fixed ring, or starfield independently.
- Pause/resume animation, reset the view and settings, hide controls, or enter fullscreen.

## Project structure

```text
BlackHole-Visual-Prototype-V3/
├── index.html          # Interface and scene canvas
├── style.css           # Responsive layout and controls
├── scene.js            # WebGL shaders, CPU fallback, textures, camera, animation
├── README.md
├── PHASE_2.md          # Development roadmap
├── .gitignore
└── .nojekyll           # Static GitHub Pages compatibility
```

The WebGL vertex and fragment shaders are embedded in scene.js. All visual textures are procedurally generated in JavaScript, including the shared starfield; no image assets or external services are required. The original V3 app files are preserved byte-for-byte and moved from the hosted site's dist/ directory to the project root. The private hosting manifest and Git metadata are deliberately omitted, as they are specific to the hosted project and unnecessary on GitHub.

## Upload to GitHub

Create an empty GitHub repository. Open a terminal in this extracted folder and run:

```sh
git init
git add .
git commit -m "Complete Phase 1 visual prototype (V3)"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace the example remote with the URL of your own repository. Alternatively, upload the extracted files directly using GitHub's file upload interface. Keep index.html, scene.js, and style.css together at the root.

For a static hosted demo using GitHub Pages, if available for your repository, choose the main branch and root folder as the publishing source in repository Settings → Pages. No build workflow is needed.

## Release checkpoint

Source of the deployed V3: commit `aa0e53dade24a6fce444e217d561e61206ceec1b`.

- V1: hybrid three-layer visual prototype, camera controls and software rendering fallback.
- V2: fine sphere outline and separated fixed ring.
- V3: uniform shared screen-space starfield, balanced by quadrant, with varied pixel sizes and brightness.

The source archive has been checked against the deployed V3 commit and JavaScript syntax has been validated. During V3 development, the CPU renderer was visually inspected from perspective, top-down and edge-on views, and the star distribution was checked at five viewport sizes. Live WebGL rendering still needs a browser/device-level verification.

Design direction and iterative feedback by the project creator, with AI-assisted implementation. No software license has been selected yet.
