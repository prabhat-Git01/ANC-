# SoundClear — Audio & Video Noise Reduction Studio

SoundClear is a frontend React + JavaScript web application designed as a studio-grade workspace for uploading audio or video recordings, inspecting real waveform data, configuring noise-reduction parameters, previewing media, and preparing jobs for a backend audio-processing pipeline.

> **Frontend-Only Notice:** This repository implements the frontend studio interface and a modular service/adapter layer. Real server-side noise cancellation and transcoded file downloads require connecting an external DSP backend.

---

## Features

- **Audio & Video Upload Validation (`src/utils/fileValidation.js`)**
  - Supports drag-and-drop, file browsing, replace, and remove workflows.
  - Validates file extensions, MIME types, non-empty size, and a `250 MB` limit.
  - Supports Audio (`MP3`, `WAV`, `M4A`, `AAC`, `OGG`) and Video (`MP4`, `MOV`, `WEBM`, `MKV`).
  - Checks browser native playback capability and reports clear validation errors/warnings.
  - Includes two synthesized test WAV recordings in `public/samples/` for immediate local testing.
- **Browser-Native Media & Waveform Inspection**
  - Reads real file size, duration, video resolution, sample rate, channel count, and peak dBFS using the HTMLMediaElement and Web Audio API (`AudioContext.decodeAudioData`).
  - Renders interactive original audio waveforms via `wavesurfer.js` with click/drag timeline scrubbing.
  - Displays honest fallback messages when a container or codec (such as `.mkv`) cannot be decoded natively by the browser.
- **Studio Processing Workspace**
  - **Modes:** `Adaptive Noise Reduction` (Suppression Intensity, Voice Preservation, Spectral Smoothing) and `Noise Gate` (Threshold dB, Attack ms, Release ms).
  - **Quick Options:** `Voice Isolation`, `De-Reverb`, and `Wind Removal` switches with explanatory tooltips.
  - **Synchronized Media Preview:** Native aspect-ratio video preview (shown only for video uploads) and unified audio transport controls (`Play/Pause`, `-5s/+5s`, scrub bar, volume/mute).
  - **Before/After Comparison:** Toggle between `Original Audio` and `Enhanced (Demo)` after running the demo processing simulation.
  - **Export & Config:** Output format selection (`WAV`, `MP3`, `AAC` for audio; `MP4`, `MOV` for video) plus real `.json` processing preset export.
- **Accessible & Responsive UI**
  - Dark studio theme (`#11131B` / `#161821`) with a light theme toggle, keyboard-accessible controls, visible focus rings, and `prefers-reduced-motion` support.

---

## Tech Stack

- **Framework:** React 19 (JavaScript, functional components & hooks)
- **Build Tool:** Vite 7
- **Waveform Visualization:** `wavesurfer.js` v7
- **Icons:** `lucide-react`
- **Linting & Formatting:** ESLint 9, Prettier 3

---

## Installation & Development Commands

```bash
# 1. Install dependencies
npm install

# 2. Start local development server (http://localhost:5173)
npm run dev

# 3. Run ESLint
npm run lint

# 4. Format source files with Prettier
npm run format

# 5. Build for production
npm run build

# 6. Preview production build locally
npm run preview
```

---

## Project Structure

```text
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
      AuthNoticeModal.jsx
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

## Current Frontend-Only Limitations

- **Demo Processing Mode:** Clicking **Start Processing** executes `runDemoProcessingJob` in `src/services/processingService.js`. It simulates job progress and generates a clearly badged **Demo Simulation** preview waveform (`buildDemoEnhancedPeaks`) rather than performing real DSP noise cancellation.
- **Audio Playback on A/B Toggle:** Selecting `Enhanced (Demo)` updates the active comparison state and highlights the simulated teal waveform, while browser audio continues playing the unmodified source stream until a backend-processed stream URL is wired in.
- **Clean File Download:** **Download Clean File (Backend Required)** is intentionally disabled with an explanatory notice so unprocessed files are never disguised as denoised exports.
- **Authentication:** `Login` and `Sign Up Free` open an informational modal indicating that no auth backend is connected.

---

## Future Backend Integration Notes

1. **Processing Adapter (`src/services/processingService.js`)**
   - Replace `runDemoProcessingJob` with multipart upload or presigned URL upload + job polling / WebSocket / SSE updates against an audio-processing service (e.g., FFmpeg + RNNoise, DeepFilterNet, or Demucs).
   - `createProcessingPayload` already produces a structured JSON configuration (`input`, `processing.method`, `processing.parameters`, `processing.enhancements`, `output.format`).
2. **Enhanced Playback & Download**
   - Return a processed media URL (and optionally server-extracted waveform peaks for containers browsers cannot decode, such as `.mkv`) from the backend job response.
   - Switch `MediaPreview` / `useAudioPlayback` to stream the processed asset when `activeVersion === 'enhanced'` and enable **Download Clean File**.
3. **Environment Configuration**
   - Copy `.env.example` to `.env.local` and configure `VITE_API_BASE_URL` when connecting a backend API.
