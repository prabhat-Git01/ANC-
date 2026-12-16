# SoundClear — Audio & Video Noise Reduction Studio

SoundClear is a studio workspace for removing background noise from audio and video recordings. The React frontend handles upload, waveform inspection, settings and A/B playback; the Python backend in `backend/` decodes the media with FFmpeg, removes the noise, and returns the cleaned file.

> **Run both parts:** `npm run backend` (noise-reduction engine on port 8000) and `npm run dev` (studio on port 5173). The dev server proxies `/api` to the backend.

---

## Features

- **Audio & Video Upload Validation (`src/utils/fileValidation.js`)**
  - Supports drag-and-drop, file browsing, replace, and remove workflows.
  - Validates file extensions, MIME types, non-empty size, and a `250 MB` limit.
  - Supports Audio (`MP3`, `WAV`, `M4A`, `AAC`, `OGG`) and Video (`MP4`, `MOV`, `WEBM`, `MKV`).
  - Checks browser native playback capability and reports clear validation errors/warnings.
  - Includes two noisy speech samples in `public/samples/` (room hum + hiss, outdoor wind) for immediate testing.
- **Live Recording (`src/components/upload/RecorderPanel.jsx`, `src/hooks/useRecorder.js`)**
  - Record from the microphone (saved as WAV) or camera + microphone (saved as H.264 MP4, or WebM where MP4 recording is unavailable), then open it straight in the studio.
  - Browser echo cancellation, noise suppression and auto gain are turned off so the studio gets the raw signal.
  - Live input level meter; recordings stop automatically before the 250 MB upload limit.
- **Browser-Native Media & Waveform Inspection**
  - Reads real file size, duration, video resolution, sample rate, channel count, and peak dBFS using the HTMLMediaElement and Web Audio API (`AudioContext.decodeAudioData`).
  - Renders interactive original audio waveforms via `wavesurfer.js` with click/drag timeline scrubbing.
  - Displays honest fallback messages when a container or codec (such as `.mkv`) cannot be decoded natively by the browser.
- **Studio Processing Workspace**
  - **AI-only:** `AI Noise Removal` (DeepFilterNet3) is fully automatic, with a single Max Noise Reduction slider. If the DeepFilterNet binary is not installed, the studio falls back to the adaptive (MMSE-LSA) engine with default settings. The adaptive, noise gate and extra filter options remain available through the API.
  - **Synchronized Media Preview:** Native aspect-ratio video preview (shown only for video uploads) and unified audio transport controls (`Play/Pause`, `-5s/+5s`, scrub bar, volume/mute).
  - **Before/After Comparison:** Toggle between `Original Audio` and `Enhanced` after processing; the playhead and play state carry over.
  - **Export & Config:** Download the cleaned file (`WAV`, `MP3`, `AAC` for audio; `MP4`, `MOV` for video) plus `.json` processing preset export.
- **Accessible & Responsive UI**
  - Dark studio theme (`#11131B` / `#161821`) with a light theme toggle, keyboard-accessible controls, visible focus rings, and `prefers-reduced-motion` support.

---

## Tech Stack

- **Framework:** React 19 (JavaScript, functional components & hooks)
- **Build Tool:** Vite 7
- **Waveform Visualization:** `wavesurfer.js` v7
- **Icons:** `lucide-react`
- **Linting & Formatting:** ESLint 9, Prettier 3
- **Backend:** Python 3.12, FastAPI, NumPy/SciPy, FFmpeg (managed with uv)

---

## Installation & Development Commands

Requirements: Node 20+, [uv](https://docs.astral.sh/uv/) (installs Python 3.12 for the backend), and FFmpeg (`brew install ffmpeg`).

```bash
# 1. Install frontend dependencies
npm install

# 2. Install backend dependencies (creates backend/.venv) and download
#    the DeepFilterNet3 binary into backend/bin/
npm run setup:backend

# 3. Start the noise-reduction engine (http://127.0.0.1:8000)
npm run backend

# 4. In a second terminal, start the studio (http://localhost:5173)
npm run dev

# Lint, format, build
npm run lint
npm run format
npm run build
```

---

## Backend (`backend/`)

FastAPI service that runs each upload as a background job: **FFmpeg decode → noise-reduction chain → FFmpeg encode**.

### DSP chain (`backend/app/dsp.py`)

| Step | When | Method |
| --- | --- | --- |
| Wind removal | toggle | 6th-order zero-phase high-pass at 100 Hz |
| AI noise removal | AI mode (default) | [DeepFilterNet3](https://github.com/Rikorose/DeepFilterNet) neural speech enhancement via the official `deep-filter` binary (`backend/app/deepfilter.py`); audio is resampled to 48 kHz for the model and back. Max Noise Reduction maps to `--atten-lim-db`; `--pf` (Post-Filter) is available through the API only |
| Adaptive noise reduction | Adaptive mode | MMSE log-spectral amplitude estimator (Ephraim–Malah) with minimum-statistics noise tracking over 1.5 s, capped at 6 dB above the recording's quiet floor so continuous speech is not mistaken for noise |
| Noise gate | Gate mode | Linked-channel RMS gate with attack/release smoothing and 30 ms hold, closes to −60 dB |
| De-reverb | toggle | Late-reverberation spectral subtraction (Lebart), RT60 ≈ 0.5 s |
| Voice isolation | toggle | Keeps 85 Hz – 8 kHz, attenuates the rest by 12 dB |

Slider mapping for Adaptive mode: **Suppression Intensity** sets noise over-subtraction and the maximum attenuation (−6 to −30 dB); **Voice Preservation** reduces over-subtraction inside the 300 Hz – 3.4 kHz speech band; **Spectral Smoothing** smooths the gain over time and frequency to reduce "musical noise".

Measured on synthetic speech with noise added at 5 dB SNR (SI-SDR, higher is better):

| Noise | Input | Adaptive (MMSE-LSA) | AI (DeepFilterNet3) |
| --- | --- | --- | --- |
| Hiss + hum | 4.5 dB | 17.7 dB | 21.3 dB |
| Fluctuating band noise | 4.5 dB | 9.9 dB | 14.6 dB |
| Wind | 4.6 dB | 5.9 dB | 13.9 dB |
| Clicks / knocks | 4.5 dB | 7.2 dB | 19.1 dB |

DeepFilterNet also raises intelligibility (STOI), and runs at roughly 0.06× real time on Apple Silicon. If the binary is missing, the AI mode is disabled in the UI and the studio falls back to Adaptive.

### Outputs

| Media | Format | Encoding |
| --- | --- | --- |
| Audio | WAV / MP3 / AAC | 24-bit PCM / 320 kbps / 256 kbps M4A |
| Video | MP4 | Video stream copied when browser-playable (H.264/HEVC/VP9/AV1), else H.264; AAC 256 kbps |
| Video | MOV | ProRes 422 + 24-bit PCM |

A browser preview (M4A for audio, MP4 for video) is generated for A/B playback.

### API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Engine, FFmpeg and DeepFilterNet status |
| `POST` | `/api/jobs` | Multipart `file` + `config` (the JSON from `createProcessingPayload`); returns `jobId` |
| `GET` | `/api/jobs/{id}` | `status`, `progress`, `stage`, `error`, and on completion `result` (URLs, peaks, size) |
| `GET` | `/api/jobs/{id}/preview` | Browser-playable cleaned preview |
| `GET` | `/api/jobs/{id}/download` | Cleaned file in the chosen format |
| `DELETE` | `/api/jobs/{id}` | Cancel a job and delete its files |

Jobs are kept in memory and stored under `backend/storage/jobs/`; files are deleted after 2 hours, when cancelled, and when the backend restarts. One job is processed at a time.

Environment variables: `SOUNDCLEAR_STORAGE` (job folder), `SOUNDCLEAR_ALLOWED_ORIGINS` (CORS, comma-separated), `SOUNDCLEAR_DEEPFILTER_BIN` (custom `deep-filter` path; otherwise `backend/bin/` or `PATH`). Frontend: `SOUNDCLEAR_BACKEND_URL` (dev proxy target) and `VITE_API_BASE_URL` (call the backend directly); see `.env.example`.

---

## Project Structure

```text
backend/
  app/
    main.py          # FastAPI routes
    jobs.py          # job queue and pipeline
    dsp.py           # noise-reduction chain
    deepfilter.py    # DeepFilterNet3 runner
    media.py         # FFmpeg decode/encode
  scripts/
    install_deepfilter.sh
  pyproject.toml
public/
  samples/
    outdoor-wind-test-sample.wav
    voice-room-hum-sample.wav
src/
  components/
    common/
      Button.jsx
      Slider.jsx
      StatusBadge.jsx
      Toggle.jsx
      Tooltip.jsx
    controls/
      ExportControls.jsx
      NoiseGateControls.jsx
      NoiseModeSelector.jsx
      NoiseReductionControls.jsx
    layout/
      Footer.jsx
      Navbar.jsx
    studio/
      AudioPlayer.jsx
      BeforeAfterToggle.jsx
      MediaPreview.jsx
      ProcessingStudio.jsx
      StudioHeader.jsx
      VideoPlayer.jsx
      Waveform.jsx
    upload/
      FileInfo.jsx
      FileValidation.jsx
      UploadZone.jsx
  hooks/
    useAudioPlayback.js
    useMediaMetadata.js
    useMediaUpload.js
  services/
    mediaService.js
    processingService.js
    waveformService.js
  styles/
    globals.css
    variables.css
  utils/
    fileValidation.js
    formatDuration.js
    formatFileSize.js
  App.jsx
  main.jsx
```

---

## Known Limitations

- **Background voices.** DeepFilterNet treats any speech as signal, so overlapping talkers or TV dialogue are kept. Separating voices would need a source-separation model such as Demucs.
- **DeepFilterNet binary.** Prebuilt for macOS (arm64/x86_64) and Linux (x86_64/aarch64) by the upstream project; other platforms fall back to Adaptive mode.
- **Memory.** Audio is decoded fully into memory (about 1.4 GB for one hour of 48 kHz stereo).
- **No accounts, no pricing:** SoundClear runs entirely on your machine and is free to use. There is no login or sign-up.
