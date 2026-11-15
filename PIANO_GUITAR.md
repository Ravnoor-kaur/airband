# Air Piano and Air Guitar delivery

Owner: Ishaq Nasiru (Ameer-sys). Demo: November 17, 2026.

## Setup and controls

Use Node supported by the locked Vite release (validated here on Node 24.22.1).

```sh
npm ci
npm run setup   # only needed for webcam tracking; keep generated files untracked
npm test
npm run build
npm run dev
```

Click **Play without camera** for a self-contained piano/guitar demonstration.
The camera can be enabled afterward. A failed camera does not disable sound or
manual controls. Keys **1–4** and the existing instrument buttons still switch
instruments. **Escape**, Stop, window blur, or hiding the page releases notes.

| Instrument | Controls |
| --- | --- |
| Piano | A W S E D F T G Y H U J = C4 C#4 D4 D#4 E4 F4 F#4 G4 G#4 A4 A#4 B4 |
| Piano pointer | Hold a canvas key or a labeled note button; release or leave that key to stop. Multiple pointers and keyboard notes can overlap. |
| Piano webcam | Straighten fingers to arm, then curl a fingertip below its joint while over a key. Hold the bend for 45 ms. Straighten, leave the key, or remove the hand to release. |
| Guitar chord | Z = C major, X = G major, C = A minor, V = F major; chord buttons also work. |
| Guitar strum | Down/up arrows or strum buttons. Click the string area for down; Shift-click for up. |
| Guitar webcam | Move the right index fingertip vertically through the central string band, inside the outlined zone. Keyboard chord selection works alongside tracked strumming. |
| Drums debug | Shift+D (moved from D so piano E4 does not toggle the drum overlay). |

The sensitivity slider makes smaller bends/slower strums easier to trigger.
Piano defaults: press depth .018, release depth .005 normalized screen height,
45 ms debounce, 200 ms maximum sample gap. Guitar defaults: .3 screen-heights/s,
.045 hysteresis either side of the zone center, 170 ms cooldown, 180 ms sample
gap, 200 ms chord dwell, and 480 ms sustain. Factory options allow further tuning.
Newly appearing bent fingers and newly appearing strumming hands do not attack.

## Contracts and ownership

- `piano.js` and `guitar.js` retain default singleton exports and the team's
  `start/update/draw/stop` lifecycle. Pure controllers accept `noteOn/noteOff`
  outputs so interaction tests do not need a browser or synth mock.
- Tracking owns mirroring. Instruments consume existing `{side, points}` values
  in normalized screen coordinates and never mirror a second time.
- `instrumentOutput.js` calls the existing `playNote/releaseNote` API and records
  the existing `noteOn/noteOff` events. There is one existing Tone PolySynth;
  neither instrument creates a synth or AudioContext. Piano and guitar currently
  share its synthesized timbre, rather than realistic sampled instruments.
- Piano reference-counts input sources by note. Playback tracks every sounding
  pitch, including incomplete chords, and releases them all on stop/completion.
  Live playing pauses during playback to avoid ownership conflicts in the shared
  synth. Finishing recording records held-note releases before ending the take.
- Audio engine, looper, theremin, and gesture classifier implementation remain
  unchanged. Main integration fixes the duplicate `startAudio` import, separates
  audio from camera startup, adds fallback controls, and handles lifecycle cleanup.
- Tracking now closes failed/replaced camera sessions and treats frozen video as
  no hands after 250 ms. Display readouts no longer overwrite startup/error text.

## Gesture coordination with Tanveer

`getGesture(hand)` currently returns `null`. Its declared contract includes
`chord_c`, `chord_g`, `chord_am`, and `chord_f`; the guitar accepts those labels
only from the left hand, after a stable dwell. No pose heuristics or accuracy
claims have been substituted for a trained model.

The agreed fist→drums, palm→piano, rock→guitar, peace→theremin mapping is unchanged.
**Arm gesture switch** explicitly pauses playing and accepts one stable switching
pose for 650 ms, then returns to playing. Conflicting targets from two hands are
ignored. In normal playing mode palm/peace cannot switch instruments. This is a
routing change that Tanveer and Ravnoor should review before merging. Tanveer
should emit chord-specific labels in playing context, especially for overlapping
palm/peace poses; raw palm/peace labels are deliberately not treated as chords.
Manual instrument/chord selection remains the dependable demo path until then.

Moutushi should review shared-synth playback exclusivity and event compatibility.
No new event schema or audio exports are required. Ravnoor should review main-loop
startup, one-shot gesture routing, and the Shift+D debug shortcut.

## Validation and limits

Baseline: clean checkout at `9a74e5a`; no tests or test script existed. After
`npm ci`, the baseline build failed on the duplicate `startAudio` declaration.
No merge markers were found. The GitHub remote HEAD matched this checkout.

Automated validation uses Node's built-in runner, without new dependencies.
Coverage includes all chromatic key geometry, black-key precedence, polyphony,
source ownership, note release, disappearance, repeat suppression, hysteresis,
stale frames, all four chords, both strum directions, cooldown, jitter, slow
motion, out-of-zone and wrong-hand rejection, lifecycle cleanup, deliberate
switch routing, recording/replay, and cancellation of queued playback.

Browser checks use the local development build in Chromium: audio startup,
manual note/chord controls, recording and playback, instrument switching, and
responsive screenshots at 390, 768, and 1280 px. Detailed final results belong in
the PR. Unit tests use synthetic landmarks; they do not validate a real camera,
classifier accuracy, physical finger ergonomics, perceived latency, or speaker
output. Firefox, Safari, mobile touch hardware, and actual webcam performance
require manual verification. The looper is an in-memory single-take recorder;
this contribution does not add persistence, quantization, or overdubbing.

## Manual demo checklist

1. Start without camera. Check output volume, hold A+D+G together, release each,
   play every black key, then switch instruments while notes are held.
2. Select all four guitar chords, strum both ways, hold an arrow to check repeat
   suppression, and press Escape while a chord sounds.
3. Record piano and guitar in one take. Finish while holding notes, play back,
   stop halfway, replay, then clear. Check that no sustained notes remain.
4. Enable camera and allow permission. Raise the physical right hand and confirm
   it controls the guitar zone. Tune sensitivity on the actual demo machine.
5. Play with two hands. Test fingers lifting, leaving keys, disappearing, moving
   slowly, and jittering. Disconnect/freeze camera and verify notes release.
6. Confirm camera denial, missing model assets, and reconnect/retry keep the
   manual demo usable. Verify drums and theremin still play and record.
7. Once Tanveer supplies the model, validate each chord label and the armed
   switching dwell. Test palm/peace without accidental switching while playing.
8. Test Tab/Enter/Space on note and strum buttons, reduced motion, window blur,
   phone/tablet touch controls, and the actual venue camera/light/speaker setup.

## Verified results and changed files

- `npm ci`: installed the locked dependencies; npm audit reported zero vulnerabilities.
- `npm run setup`: copied the MediaPipe runtime and downloaded its hand model.
- `npm test`: 16 passing tests.
- `npm run build`: successful Vite production build, without build warnings.
- `node --check` on every source/test JavaScript file and `git diff --check`: passed.
- Chromium smoke checks: camera-free startup, camera-denied fallback, piano input,
  chord buttons/keyboard, strum controls, mixed-instrument recording/playback,
  stop/clear, gesture arm/Escape, and 390/768/1280 px visual inspection. No browser
  console errors or warnings were reported during the final checks. Physical
  speaker output and webcam gestures were not verified.

| Files | Purpose |
| --- | --- |
| `src/instruments/piano.js`, `pianoController.js` | Keyboard rendering, key geometry, polyphonic press/release state |
| `src/instruments/guitar.js`, `guitarController.js` | Chord display, stable selection, bidirectional strumming |
| `src/audio/instrumentOutput.js`, `notePlayback.js` | Existing audio/recording adapter and polyphonic playback cleanup |
| `src/tracking/gestureRouter.js`, `handTracker.js` | Explicit switching mode, camera cleanup and stale-frame handling |
| `src/ui/instrumentControls.js`, `display.js`, `effects.js` | Accessible manual input, persistent status, reduced-motion effects |
| `src/main.js`, `index.html`, `src/style.css` | Startup, lifecycle, recording integration and responsive interface |
| `src/instruments/drums.js` | Shift+D debug shortcut to avoid piano D conflict |
| `tests/instruments.test.js`, `tests/looper.test.js`, `package.json` | Built-in Node test runner and behavior coverage |
| `README.md`, `PIANO_GUITAR.md` | Controls, setup, integration contracts, validation and rehearsal checklist |
