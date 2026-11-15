# AirBand

Play drums, piano, guitar and theremin with your webcam, keyboard or mouse.

## First-time setup

```sh
git clone https://github.com/Ravnoor-kaur/airband.git
cd airband
npm ci
npm run setup   # copies MediaPipe runtime and downloads the hand model
npm run dev
```

Open the local URL and choose **Start camera and sound** or **Play without camera**.
Use buttons or keys **1–4** to select an instrument.

## Piano and guitar

**Easy Mode** is the default: curl each finger to play its assigned piano note,
or show **1/2/3/4 left-hand fingers** for **C/G/Am/F** and strum with your right
hand anywhere in view. Optional open/curled-hand calibration tunes finger
thresholds. Easy playing poses cannot switch instruments.

**Classic Mode** retains the 12-note virtual keyboard and fixed guitar strum
zone. Keyboard/pointer fallbacks work in both modes:

- Piano: **A W S E D F T G Y H U J** for C4–B4.
- Guitar: **Z X C V** for chords, **Up/Down arrows** to strum.
- **Escape** stops notes. Recording works without a webcam.

Run `npm test` and `npm run build`. For browser integration checks, open
`/tests/browser.html` on the development server and click **Run integration
checks** (brief sound may play; no camera needed).

See [PIANO_GUITAR.md](PIANO_GUITAR.md) for mappings, calibration, tuning, contracts,
validation limits, teammate review requests and the manual webcam checklist.

## Collaboration

Work on a feature branch and open a pull request into main. Shared audio, gesture,
tracking and application changes need team review before merging.
