# Pro Cricket 4D (Android)

A 100% offline, hardware-accelerated 3D/4D cricket game packaged as a native installable Android APK (`ProCricket4D.apk`), built with Three.js WebGL2 inside a fullscreen landscape Android WebView shell.

## What's Inside

- **Articulated 3D/4D Cricketers (`src/scene/playerModel.js`)**: Hierarchical skeletal rigs with helmets, visors, metallic grilles, ribbed batting/keeping pads, gloves, English willow bats, team jerseys with back numbers, and dynamic animations (batting stance, backlift, full swing arcs, 360° bowling windmill action, spin loop, wicketkeeper crouch, fielder chase/dive, celebrations, and umpire signals for 4 / 6 / OUT / WIDE).
- **Authentic Cricket Physics (`src/core/physics.js`)**: Real 20.12m (22-yard) pitch dimensions, Magnus swing aerodynamics, pitch-type bounce & spin deviation (`Balanced`, `Green Pace`, `Dusty Spin`), timing-based bat-ball contact (sweet spot, early/late drift, edges, defensive blocks), flying LED stumps & bails, outfield grass rolling friction, and 4/6 boundary detection.
- **Broadcast 3D Stadium (`src/scene/stadium.js`)**: Day / Dusk / Night Floodlight atmospheres, multi-tier grandstands with crowd depth, glowing fascia ribbon, live Jumbotron scoreboard, perimeter LED sponsor boards, sight screens, and 30-yard dotted circle.
- **Pro Cameras & Hawk-Eye Replay (`src/scene/engine.js`)**: Behind-Batsman (`BAT`), TV Bowler-End (`TV`), and Helmet (`FP`) cameras, dynamic follow-ball tracking, and slow-motion orbiting Hawk-Eye replay with 3D trajectory ribbon.
- **8 International Teams & Squads (`src/core/teams.js`)**: India, Australia, England, South Africa, Pakistan, New Zealand, West Indies, and Sri Lanka.
- **Procedural Stadium Audio (`src/core/audio.js`)**: Offline Web Audio API willow crack, pitch bounce, stump rattle, crowd roar swells, and boundary stings.
- **Android Integration (`android/`)**: Hardware-accelerated fullscreen landscape activity, offline bundled assets, haptic vibration bridge, keep-screen-on, custom launcher icon, and hardware back-button pause handling.

## Install on Android

1. Copy `/home/antigravity/pro-cricket-4d/ProCricket4D.apk` to your Android phone.
2. Open the APK file and allow **"Install from unknown sources"** if prompted.
3. Launch **Pro Cricket 4D** (runs fully offline in landscape mode).

Or install via ADB over USB:

```bash
adb install -r ProCricket4D.apk
```

## Controls

### Batting (Touch & Keyboard)
- **Shot Direction Wheel** (`WASD` / Arrows): Aim 360° (Straight, Cover, Cut, Third Man, On Drive, Pull, Hook, Fine Leg).
- **Footwork** (`FRONT` / `BACK` or `Q` / `E`): Match footwork to ball length.
- **Swing Buttons**: `LOFT` (`Space`), `DRIVE` (`J` / `Enter`), `BLOCK` (`K`).
- **Running**: Tap `RUN!` (`R`) or `STAY` while the ball is in the outfield.

### Bowling (Touch & Keyboard)
- **Target Reticle**: Drag directly on the 3D pitch (or use `WASD` / Arrows).
- **Deliveries**: `FAST`, `SWING`, `BOUNCER`, `YORKER`, `SPIN`.
- **Release Meter**: Tap `BOWL` (`Space` / `Enter`) to start, tap again in the green zone to release.
- **Field Presets**: Cycle `FLD: BAL / ATT / DEF` from the top bar.

## Rebuild From Source

```bash
npm install
npm run build
rm -rf android/app/src/main/assets/www/*
cp -r dist/* android/app/src/main/assets/www/
cd android && ANDROID_HOME=/opt/android-sdk gradle assembleDebug --no-daemon
cp app/build/outputs/apk/debug/app-debug.apk ../ProCricket4D.apk
```
