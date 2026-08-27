# Volumino

Volumino is a browser block puzzle with two switchable modes:

- **2D Classic** — a familiar 10 × 20 line-clearing game.
- **3D Volume** — a true 4 × 4 × 10 volumetric well with polycube movement, rotation on three axes, and plane clearing.

Both modes are rendered with Three.js and keep separate top-five leaderboards in browser `localStorage`.

## Run locally

Requires Node.js 22+ and pnpm.

```bash
pnpm install
pnpm dev
```

## Controls

### 2D

- Arrow keys or A/D/S: move
- Z/X: rotate
- Space: hard drop
- P or Escape: pause

### 3D

- WASD or arrow keys: move across the X/Z plane
- Q/E: rotate around Y
- Z/X: rotate around X
- C: rotate around Z
- Drag the well: orbit the camera
- Pinch or mouse wheel: zoom the camera
- Movement follows the current camera view, so left/right/up/down always match the screen
- `ISO` / `TOP`: instantly reset to an easy-to-read camera angle
- Space: hard drop
- P or Escape: pause

Touch controls appear on narrow screens.

## Builds

```bash
pnpm build         # application build
pnpm build:pages   # static GitHub Pages build in dist-pages/
```

The workflow at `.github/workflows/deploy-pages.yml` publishes `dist-pages/` whenever `main` is pushed. In the GitHub repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

Leaderboard data stays on the current device and is not uploaded anywhere.
