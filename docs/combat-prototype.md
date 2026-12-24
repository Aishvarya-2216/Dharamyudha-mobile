# Combat and runtime architecture

Dharmayudha is a two-fighter, one-arena game: Rama and Ravana fight in the
Court of Lanka. The playable combat screen is `prototype.html`; the root page
is the Rama character viewer and links to the game.

## Runtime boundaries

| Module | Responsibility |
| --- | --- |
| `src/combat.ts` | Deterministic fixed-step match state, attacks, hitboxes, damage, guard, movement, rounds and ultimates. |
| `src/roster.ts` | Fighter IDs, model/rig references, weapon data, attack properties and character-specific ultimate data. |
| `src/opponent.ts` | CPU observation, spacing and tactical decisions; its actions use the same input model as a player. |
| `src/controls.ts` | Keyboard and touch input, including diagonal jump and roll gestures. |
| `src/render.ts` | Babylon.js scene creation, WebGL lifecycle, asset loading, character animation, arena, camera and effects. |
| `src/main.ts` | Menus, match startup/teardown, HUD, settings and round presentation. |
| `src/platform.ts` | Capacitor lifecycle, haptics and local preference integration. |

The simulation advances at 60 fixed updates per second independently of render
frequency. The renderer consumes the current simulation state; it does not
decide hits or round outcomes. CPU decisions are seeded in automated match
tests so movement, attack selection and difficulty results are reproducible.

## Controls

- Touch: drag the left joystick to move; vertical gestures jump or crouch;
  diagonal-up jumps and diagonal-down rolls can cross the opponent.
- Touch: Punch, Kick, Weapon, Block, Dodge and Special buttons. Heavy attack is
  crouch plus Kick. Special requires a full meter.
- Keyboard: WASD or arrows to move, J/K/L for attacks, U to block, Space to
  dodge, I for Special and Escape to pause.

## Local development and verification

```sh
npm ci
npm run dev
npm run check
npm test
npm run build
```

The production build is self-contained in `dist/`. `npx cap sync ios` and
`npx cap sync android` copy that same web bundle into the native projects.
Models, animation libraries, textures, audio and decoder binaries are local;
the game does not fetch gameplay assets from a runtime CDN.

See [README.md](../README.md) for player-facing controls and compatibility,
[docs/ARCHITECTURE.md](ARCHITECTURE.md) for platform packaging, and
[TEST_REPORT.md](../TEST_REPORT.md) for verified results.
