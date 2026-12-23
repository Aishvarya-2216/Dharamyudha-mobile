# DHARMAYUDHA

A landscape 2.5D fighting game inspired by the Ramayana. Play Rama or Ravana in the Court of Lanka, fight the computer over a best-of-three match, or practice against a dummy with configurable guard.

## Play on iPhone

1. Open the deployed URL or the authenticated Codex preview in Safari. If the preview asks you to sign in, use the ChatGPT account that owns the Cloud session.
2. Rotate to landscape and choose **Fight vs. CPU** or **Practice**. Select a fighter and tap **Enter the arena**.
3. Drag the left stick to move, jump, and crouch. Tap the attack buttons with your right thumb. Hold crouch and tap **Kick** for a heavy attack. After a hit, try **Punch → Kick → Weapon** to chain attacks.
4. To add the game to your Home Screen from a compatible HTTPS deployment, tap Safari’s **Share → Add to Home Screen**. Open a fight while online once to cache the arena, both fighters, and the rendering code. The preview may require an authenticated session and a running Cloud computer.

For keyboard play, use **WASD** or **arrow keys** to move, **J** for punch, **K** for kick, **L** for weapon, **U** or **Shift** to block, **I** for special, **Space** to dodge, and **Esc** to pause. A special costs 45 energy. A tied timer enters sudden death. The next damage swing decides that round. Drawn rounds do not award a win.

## Build

Use Node.js 24. Install with the committed lockfile.

```sh
npm ci
npm run dev
npm run check
npm test
npm run build
npm run preview
```

The production app is self-contained in `dist/`. Serve it from an HTTP or HTTPS origin. A file URL cannot initialize the module loader or the service worker.

## Deploy

When GitHub Pages is available for this repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. A push to `main` or a manual run of **Verify and deploy Dharmayudha** checks types, runs Vitest, builds the app, and deploys the Pages artifact. Relative URLs support a project site under `/Dharamyudha-mobile/`. When Pages configuration is unavailable, the workflow retains the verified Pages artifact under the Actions run.

## Architecture

| Location | Purpose |
| --- | --- |
| `src/combat.ts` | Framework-free 60 Hz combat simulation, buffered inputs, attack timing, collision tests, hit events, health, energy and round state |
| `src/roster.ts` | Character IDs, model and rig references, weapons, stats and attack data |
| `src/opponent.ts` | CPU decisions using the same inputs as the player |
| `src/controls.ts` | Keyboard and independent touch pointer inputs |
| `src/render.ts` | Lazy Babylon.js WebGL 2 loading, model poses, camera, lighting and pooled effects |
| `src/main.ts` | Menu and match lifecycle, HUD and settings |
| `tools/service-worker.js` | Versioned production shell cache and on-demand game asset cache |

The match and roster provide boundaries for adding story chapters, progression, and equipment data later. Fighter IDs, weapon-compatible move tables, and rig references can be reused across modes. The fixed-step simulation can be driven by remote inputs in a future multiplayer project. Networking, persistence, synchronization, and replay are future work.

The illustrated title screen uses concept art. The two in-engine fighters are original development GLBs with articulated rigs and procedural poses. See [BUILD_STATUS.md](BUILD_STATUS.md), [TEST_REPORT.md](TEST_REPORT.md), and [ASSET_LICENSES.md](ASSET_LICENSES.md).
