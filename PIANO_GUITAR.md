# AirBand Piano & Guitar: Easy and Classic controls

Owner: Ishaq Nasiru (Ameer-sys). Demo Night: November 17, 2026.
This extends PR #5 and commit cb0cfae; it preserves the original Classic controllers.

## Start and choose a mode

```sh
npm ci
npm run setup   # webcam runtime/model; generated assets stay ignored
npm test
npm run build
npm run dev
```

Choose **Start camera and sound**, or **Play without camera**. Easy Mode is the
default for Piano and Guitar. The **Webcam controls** selector switches both
instruments between Easy and Classic. Mode changes release live notes and reset
stale gesture history. Keyboard/pointer controls work in either mode.

Instrument buttons and **1–4** always select drums, piano, guitar, theremin.
**Escape** and Stop silence live notes and playback. Window blur/hiding the page
also stops notes. **Turn camera off** releases live notes but keeps a recorded
take playing. Changing instrument or control mode likewise preserves playback.
Live input pauses during playback because the team shares one PolySynth.

## Easy Piano: fingers become notes

Hold your palms toward the camera anywhere in view. Curl a finger to sustain its
note; straighten it to release. Several curls form a chord. There is no keyboard
region to aim for. The hand panels show Extended, Curled, Releasing, or Not
tracked, plus each finger's pitch and a separate list of active notes.

| Physical hand | Pinky | Ring | Middle | Index | Thumb |
| --- | --- | --- | --- | --- | --- |
| Left | C4 | D4 | E4 | F4 | G4 |
| Right | E5 | D5 | C5 | B4 | A4 |

The mapping is `EASY_PIANO_NOTES` in `src/instruments/pianoModes.js`.

Detection uses joint angles and normalized segment distances, preferably from
MediaPipe world landmarks (meters). The fallback corrects normalized image y for
aspect ratio. Thumb detection additionally measures opposition across the palm.
It does not use fingertip screen height as the Easy press signal. Defaults use
60 ms press / 40 ms release debounce and separate press/release thresholds.
Brief loss of an individual finger retains its note for at most 160 ms after the
last usable sample; sustained loss releases it. Stationary curls never retrigger.

### Optional calibration

Open **Optional finger calibration**, then **Calibrate fingers** with the camera
running. Show both open hands for a stable 650 ms capture (at least eight distinct
frames). Curl all fingers, including thumbs, then choose **Capture curls** and
hold still for the second capture. The two baselines produce individual
press/release thresholds for all ten fingers, shared by both Easy instruments.

Missing/unstable landmarks restart capture. Indistinguishable open/curled poses
are rejected; prior settings remain intact. Cancel at any time, or use **Reset
calibration** to restore defaults. Settings last only for this page session; no
images or landmark recordings are persisted. Webcam note recognition pauses
during calibration, but manual controls remain available. Open a hand after
successful capture to resume playing. Defaults work without calibration.

This workflow is tested on synthetic geometry, not validated across real users.

## Easy Guitar: count and strum

Show extended fingers on your **physical left hand**:

| Extended fingers | Chord | Notes |
| --- | --- | --- |
| 1 | C major | C4 E4 G4 |
| 2 | G major | G3 B3 D4 |
| 3 | A minor | A3 C4 E4 |
| 4 | F major | F3 A3 C4 |

Any finger combination counts, including the thumb. Hold the pose for 250 ms
after finger states settle. Zero/five fingers or a missing/unstable pose leave
the previous chord selected. Selecting or holding a chord does not produce sound.
A manual chord selection wins over a held count until that count changes.

Move your **physical right hand** up/down anywhere in view to strum. Motion uses
the wrist and four palm knuckles rather than a fingertip or fixed line. It must
cover roughly half a palm width with sufficient speed. There is one trigger per
stroke, a 170 ms cooldown, and a clear reversal to re-arm. Small jitter, slow
drift, stationary hands and reacquisition cannot strum. Chords release after the
existing 480 ms sustain. The UI shows count, tracking and the last direction.

## Classic and fallback controls

Classic Piano retains the 12-note C4–B4 canvas keyboard, original black/white key
geometry and curl-over-key behavior. Classic Guitar retains the right-index
strumming zone and the classifier's declared chord labels. `getGesture` still
returns null, so Classic webcam chord selection needs the team's trained model.
Easy chord counts work independently of that classifier.

- Piano keyboard: **A W S E D F T G Y H U J** = C4 C#4 D4 D#4 E4 F4 F#4 G4 G#4 A4 A#4 B4.
- Piano pointer: hold a canvas key or labeled note button. Leaving a canvas key
  releases that pointer's note. Touch/keyboard sources may overlap.
- Guitar: **Z/X/C/V** = C/G/Am/F; **Up/Down arrows** strum. Chord/strum buttons
  also work. Click the strings for down, Shift-click for up.
- The sensitivity slider adjusts both Easy and Classic thresholds.
- Drum debug remains **Shift+D**, as introduced in the original PR.

## Tracking and routing contracts

MediaPipe Tasks processes the unmirrored video element. Its Left/Right labels
refer to the subject's physical hands; only display x is mirrored. The earlier
legacy-label swap has been removed. See the [current Tasks output contract](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker).
The tracker keeps `{side, score, points}` and adds optional `worldPoints`,
`frameTime` and `aspectRatio`. Existing instrument consumers remain compatible.

Easy modes require confident, unique handedness labels (at least .75) and a
120 ms acquisition dwell. They reject suspicious identity jumps or conflicting
nearby-hand labels rather than abruptly transferring notes. Crossing/occluded
hands can therefore cause a brief safe dropout. There is no perfect identity
recovery guarantee. Confirm physical handedness on the actual webcam.

Easy Piano/Guitar cannot arm or execute global pose navigation. Both the UI and
the router enforce this. Playing a fist, palm, peace or rock cannot navigate.
Classic, Drums and Theremin retain explicitly armed, one-shot 650 ms gesture
switching and the unchanged mappings: fist→drums, palm→piano, rock→guitar,
peace→theremin. All modes retain visible buttons and keys 1–4.

## Shared audio and teammate review

The original audio engine and looper are unchanged. Piano and guitar call the
same playNote/releaseNote functions and record noteOn/noteOff events. They use
one existing synth/context. Piano's source ownership prevents one input from
releasing another's note. Live lifecycle is now separate from playback lifecycle,
so navigation and camera shutdown do not cancel a recording's playback.

- **Tanveer:** review physical-handedness conversion, confidence/identity gates,
  world-landmark measurements and thumb thresholds. Supply/test classifier labels
  for Classic and global navigation. Easy does not depend on classifier training.
- **Ravnoor:** review mode selector, camera shutdown/start cancellation, router
  policy and the removal of playback cancellation on instrument switching. Drums
  behavior is unchanged and covered by browser regression checks.
- **Moutushi:** review ten-note polyphony and source cleanup through the existing
  event API, plus playback independence. Both instruments retain the team's
  synthesized timbre; no new samples or synth configuration were added.

## Validation

Verified baseline: clean cb0cfae checkout on feature/ishaq-piano-guitar, open PR #5,
16 passing tests and a successful build. No dependency installation was needed.

Final local checks:

- `npm test`: **47 passing** deterministic tests, including the original 16.
- `npm run build`: successful, without build warnings.
- `node --check` for all source/test JavaScript and `git diff --check`: passed.
- Open `/tests/browser.html` under `npm run dev`, then click **Run integration
  checks**: **7 passing** browser checks using the real app DOM, single audio
  engine and looper. They cover manual input, Easy note mapping, mode release,
  chord counts, playback independence, camera shutdown, drums and theremin.
- Chromium visual inspection at 390, 768 and 1280 px; mobile horizontal-overflow
  check passed. Browser checks produced no console errors/warnings.

The development test page is not a production entry or runtime dependency.
Synthetic tests do not establish physical speaker output, camera accuracy,
comfort, calibration reliability, or perceived latency. Safari/Firefox and real
touch hardware remain untested. Edge-on hands, occlusion, strong perspective,
poor light and very small hands in frame can reduce detection quality.

## Manual webcam rehearsal

1. Start camera; hold both hands open without notes. Verify the physical left
   and right panels, including when hands move or cross in the mirrored preview.
2. Curl one finger, hear its assigned note, hold without retriggering, straighten
   and confirm release. Repeat for all ten fingers; test thumbs separately.
3. Curl multiple fingers. Move hands around and nearer/farther without extra
   attacks. Briefly leave the frame and confirm safe release/reacquisition.
4. Test defaults, then open/curled calibration, cancellation and reset. Repeat
   with different users and hand sizes if possible.
5. Guitar: show every count 1–4 with different combinations. Verify zero/five
   preserve the chord. Hold the pose silently, then strum repeatedly up/down.
6. Confirm jitter/slow drift stay silent, and keyboard chords work with webcam
   strumming. Test away from the old string zone and after tracking loss.
7. While notes sound, change mode/instrument, turn camera off, press Escape,
   switch windows and hide the page. Confirm no held notes remain.
8. Record a mixed take. During playback, switch instruments/modes and turn camera
   off: playback continues. Stop/clear must still silence it.
9. Recheck Classic keyboard geometry/strum zone, fallbacks, drums and theremin.
   Test keyboard focus/Tab/Enter/Space, phone touch, and venue lighting/speakers.

## Changed files for this update

| Area | Files |
| --- | --- |
| Finger detection/calibration | `src/tracking/fingerState.js`, `fingerCalibration.js` |
| Hand identity and palm motion | `src/tracking/handIdentity.js`, `palmStrummer.js` |
| Shared tracking/routing | `src/tracking/handTracker.js`, `motion.js`, `gestureRouter.js` |
| Easy/Classic integration | `src/instruments/pianoModes.js`, `guitarModes.js`, `performanceSession.js` |
| Instrument rendering and note allowance | `src/instruments/piano.js`, `guitar.js`, `pianoController.js` |
| Application and controls | `src/main.js`, `src/ui/instrumentControls.js`, `index.html`, `src/style.css` |
| Unit tests and fixtures | `tests/easyModes.test.js`, `easyIntegration.test.js`, `fingerState.test.js`, `fixtures/hands.js` |
| Browser regression runner | `tests/browser.html`, `tests/browser-smoke.js` |
| Documentation | `README.md`, `PIANO_GUITAR.md` |
