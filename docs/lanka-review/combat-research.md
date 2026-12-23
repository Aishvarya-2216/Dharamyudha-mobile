# Combat references and implementation decisions

Reviewed 23 December 2026. The scope is the existing Rama versus Ravana duel, with one stick and Punch, Kick and Ultimate.

## Verified references

Bandai Namco describes TEKKEN 8 as an Unreal Engine 5 game with newly built character models, detailed skin and hair, and character-specific motion. Its Heat system emphasizes offensive pressure and enhanced character abilities. Rage Arts and signature combinations are part of that combat design. Its My Replays & Tips feature allows players to revisit mistakes and practise responses. These descriptions establish design goals, rather than reproducible details of its animation controller, hit detection, rendering budget or frame data. [Official TEKKEN 8 page](https://tekken.com/) · [Bandai Namco Europe](https://en.bandainamcoent.eu/tekken/tekken-8)

Nekki’s Shadow Fight Arena site describes mobile fighting controls and character-specific abilities. Its combat advice explicitly emphasizes choosing attacks for the distance, avoiding and blocking attacks, exploiting openings, and managing shadow energy. These support a mobile combat design based on timing, spacing and resource decisions. The pages reviewed do not establish a specific engine configuration or the source code of its collision and animation systems. [Official Shadow Fight Arena site](https://shadowfight.com/)

## Application to Dharmayudha

| Reference principle | Current implementation or decision |
| --- | --- |
| Clear attack decisions on mobile | Retain the single joystick and three buttons. Directions are sampled when the player presses an attack. Existing high, middle and low attacks allow crouching, retreating guard and low sweeps to matter. |
| Spacing and recovery | Existing attack startup, active and recovery windows remain authoritative. Confirmed-hit links and recovery punish opportunities remain in place. The new full-meter ultimate input is buffered for up to 45 simulation frames so it can survive a preceding attack’s recovery. |
| Offensive resource commitment | Both ultimates spend a full meter in the duel. The local rule now protects a committed ultimate from ordinary high and middle hits after frame 6 through the active window. Damage still applies. Low attacks, another ultimate, lethal damage and the early vulnerable startup can interrupt it. These are Dharmayudha’s own balance values. |
| Readable interruption | A canceled ultimate produces a brief interruption message. A canceled move should not look like a successful attack with missing graphics. |
| Continuous character presentation | Equipment visibility is applied after animation blending. The earlier idle clip can no longer zero the current weapon’s visibility scale. Each fresh match clears animation blending state. |
| Practice and review | Repeat the weapon sequence from stance, a queued punch recovery and reset for both fighters. Record rendered pose progression and visible equipment, beyond checking target damage. |
| Time to learn and respond | Default duel rounds are now 90 simulation seconds. Settings offer 60, 90 and 120 seconds for the next match. Pauses and menus continue to stop combat. |
| Visual presentation | Preserve the supplied characters, retargeted reactions, gold impacts and weapon trails. Better authored foot contact, clothing motion and facial detail remain art work. The browser renderer and hardware budget must be measured separately from the console reference. |

## Competitive verification still required

A comparison with Shadow Fight needs a named release and build, the same physical iPhone and comparable settings. Record touch-to-first-pose delay, contact timing, frame-time distribution, loading, dropped inputs and repeated full matches. A comparison with TEKKEN 8 should define the specific quality being assessed, such as legible anticipation, follow-through or camera readability, and include footage from the reference platform. Public product descriptions alone cannot establish that this game outperforms either reference.
