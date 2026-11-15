# AirBand

Play drums, piano, guitar and theremin in the air with your webcam.

## First-time setup

```bash
git clone <repo-url>
cd airband
npm install
npm run setup   # copies MediaPipe files and downloads the hand model
npm run dev
```

Open http://localhost:5173, press **Start camera and sound**, and allow camera access.
Keys 1–4 switch instruments until the gesture model is ready.

## Where things live

See "Project setup and folder structure" in the AirBand work plan.
Each person mostly edits their own files. Work on a branch and open a pull request into `main`.

## Piano and guitar

Click **Play without camera** to start a keyboard/pointer demo. Piano uses
A W S E D F T G Y H U J; guitar uses Z X C V for chords and ↑ / ↓ for strums.
Escape stops notes. Recording works without a webcam. Gesture switching is
explicitly armed to avoid conflicts with guitar chord poses.

Run `npm test` for the dependency-free interaction and looper tests. See
[PIANO_GUITAR.md](PIANO_GUITAR.md) for setup, tuning, gesture contracts, known
limitations, teammate coordination, and the manual demo checklist.
