# Lanka duel rules draft

This branch isolates the opt-in rules at `/prototype.html?rules=lanka` in the development prototype. That route is for testing the combat simulation and input only. The production Rama review keeps its existing entry point.

The simulation uses fixed 60 Hz steps. It accepts Punch, Kick, and Ultimate, guards automatically against frontal attacks while retreating, and starts each round with an empty ultimate meter. Standing and crouching kicks, close-range checks, and confirmed attack chains reuse the existing mechanics.

In Lanka mode, Brahmastra separates from Rama on the active frame, moves independently of his recovery, and applies damage, guarding, hit stun and knockback at contact. Ravana’s ultimate uses the existing directional active-frame window. The model and effects layers still need to drive the release and impact visuals from the simulation clock.

## Asset integration

The supplied binaries could not be downloaded during this work because the selected Cloud environment failed startup. Preserve the two original files byte-for-byte. At integration, inspect their clip names, armatures and weapon node hierarchy. Blend into Rama’s **Standing Draw Arrow** clip, key his hand and bowstring release against the projectile spawn frame, and hold the rendered arrow on its mount until that event. Use Ravana’s **Great Sword Casting** clip and align the damaging interval with the sword arc. Weapon visibility, trails and camera effects should follow ultimate state and reset on interruption, recovery, and round end.

The battlefield, supplied-asset rendering, cinematic effects, and device verification are pending.
