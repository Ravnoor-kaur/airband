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
