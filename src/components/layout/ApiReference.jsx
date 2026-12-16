import { useState } from 'react';
import { Button } from '../common/Button';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const ENGINE_URL = 'http://127.0.0.1:8000';

const JOB_RESPONSE = `{
  "jobId": "b9e5681eb3114f7eaf93c9478a1ae2f4",
  "status": "processing",        // queued | processing | completed | failed | cancelled
  "progress": 42.5,              // 0–100
  "stage": "Decoding audio track...",
  "error": null,
  "result": null                 // filled in once status is "completed"
}`;

const ENDPOINTS = [
  {
    method: 'GET',
    path: '/api/health',
    summary: 'Engine status and capabilities',
    description:
      'Reports whether FFmpeg and the AI noise-removal engine are available. The studio calls this before every job.',
    responses: [['200', 'Engine status']],
    example: `{
  "status": "ok",                // "degraded" when FFmpeg is missing
  "engine": "soundclear-dsp",
  "ffmpeg": true,
  "deepfilter": true,
  "maxUploadBytes": 262144000
}`,
    tryable: true,
  },
  {
    method: 'POST',
    path: '/api/jobs',
    summary: 'Upload a file and start a cleaning job',
    description:
      'multipart/form-data with two fields: file (MP3, WAV, M4A, AAC, OGG, MP4, MOV, WEBM or MKV, up to 250 MB) and config (a JSON string, shown below). Returns immediately; processing runs in the background.',
    responses: [
      ['202', 'Job created, returns the job object'],
      ['400', 'config is not a JSON object, or the file is empty'],
      ['413', 'File exceeds 250 MB'],
      ['415', 'Unsupported file extension'],
    ],
    example: `// config field
{
  "processing": {
    "method": "ai",              // "ai" | "adaptive" | "gate"
    "parameters": {
      // ai:       attenuationLimitDb (100), postFilter (false)
      // adaptive: suppressionIntensity (68), voicePreservation (78), spectralSmoothing (45)
      // gate:     thresholdDb (-42), attackMs (12), releaseMs (180)
      "attenuationLimitDb": 100,
      "postFilter": false
    },
    "enhancements": { "voiceIsolation": false, "deReverb": false, "windRemoval": false }
  },
  "output": { "format": "wav" }  // audio: wav | mp3 | aac   video: mp4 | mov
}`,
  },
  {
    method: 'GET',
    path: '/api/jobs/{jobId}',
    summary: 'Poll job status and progress',
    description: 'Poll this until status is completed, failed or cancelled. Jobs expire after 2 hours.',
    responses: [
      ['200', 'Job object'],
      ['404', 'Job not found or expired'],
    ],
    example: `${JOB_RESPONSE}

// when completed, "result" contains:
{
  "previewUrl": "/api/jobs/{jobId}/preview",
  "downloadUrl": "/api/jobs/{jobId}/download",
  "downloadFilename": "interview-clean.wav",
  "outputFormat": "wav",
  "outputSizeBytes": 5292044,
  "originalPeaks": [ ... ],
  "enhancedPeaks": [ ... ],
  "sampleRate": 48000,
  "channels": 2,
  "mode": "ai"
}`,
  },
  {
    method: 'DELETE',
    path: '/api/jobs/{jobId}',
    summary: 'Cancel a job and delete its files',
    description: 'Stops a queued or running job and removes everything stored for it.',
    responses: [
      ['204', 'Cancelled and removed'],
      ['404', 'Job not found or expired'],
    ],
  },
  {
    method: 'GET',
    path: '/api/jobs/{jobId}/preview',
    summary: 'Stream the browser-playable preview',
    description:
      'An M4A for audio jobs, or an H.264 MP4 for video jobs (also used for MOV output, which browsers cannot play).',
    responses: [
      ['200', 'Media stream'],
      ['404', 'Job not found or expired'],
      ['409', 'Job has not finished processing'],
    ],
  },
  {
    method: 'GET',
    path: '/api/jobs/{jobId}/download',
    summary: 'Download the cleaned file',
    description: 'Sent as an attachment, named after the original file with a -clean suffix.',
    responses: [
      ['200', 'File attachment'],
      ['404', 'Job not found or expired'],
      ['409', 'Job has not finished processing'],
    ],
  },
];

const CURL_QUICKSTART = `# 1. Start a job
curl -F "file=@interview.mp4" \\
     -F 'config={"processing":{"method":"ai"},"output":{"format":"mp4"}}' \\
     ${ENGINE_URL}/api/jobs

# 2. Poll until "status" is "completed"
curl ${ENGINE_URL}/api/jobs/<jobId>

# 3. Download the result
curl -OJ ${ENGINE_URL}/api/jobs/<jobId>/download`;

function HealthTry() {
  const [state, setState] = useState({ loading: false, body: null, error: null });

  const run = async () => {
    setState({ loading: true, body: null, error: null });
    try {
      const response = await fetch(`${API_BASE}/api/health`, { cache: 'no-store' });
      const body = await response.json();
      setState({ loading: false, body: JSON.stringify(body, null, 2), error: null });
    } catch {
      setState({
        loading: false,
        body: null,
        error: 'Could not reach the engine. Start it with npm run backend.',
      });
    }
  };

  return (
    <div className="api-try">
      <Button variant="secondary" size="sm" onClick={run} disabled={state.loading}>
        {state.loading ? 'Sending…' : 'Send request'}
      </Button>
      {state.body && <pre className="code-block api-try-output">{state.body}</pre>}
      {state.error && <p className="api-try-error">{state.error}</p>}
    </div>
  );
}

export function ApiReference() {
  return (
    <article id="api" className="info-panel">
      <div className="info-panel-header">
        <h2 className="info-panel-title">API Endpoints</h2>
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          LOCAL ENGINE · {ENGINE_URL}
        </span>
      </div>

      <p className="api-intro">
        The studio is a thin client over a local REST API, so you can script it too. No API key or
        account needed. Interactive OpenAPI docs are served by the engine at{' '}
        <a href={`${ENGINE_URL}/docs`} target="_blank" rel="noreferrer">
          <code>{ENGINE_URL}/docs</code>
        </a>
        .
      </p>

      <div className="api-endpoints">
        {ENDPOINTS.map((ep) => (
          <details key={`${ep.method} ${ep.path}`} className="api-endpoint">
            <summary className="api-endpoint-summary">
              <span className={`api-method api-method-${ep.method.toLowerCase()}`}>
                {ep.method}
              </span>
              <code className="api-path">{ep.path}</code>
              <span className="api-summary-text">{ep.summary}</span>
            </summary>
            <div className="api-endpoint-body">
              <p className="info-item-desc">{ep.description}</p>
              <ul className="api-responses">
                {ep.responses.map(([code, text]) => (
                  <li key={code}>
                    <span className={`api-status api-status-${code[0]}xx`}>{code}</span>
                    {text}
                  </li>
                ))}
              </ul>
              {ep.example && <pre className="code-block">{ep.example}</pre>}
              {ep.tryable && <HealthTry />}
            </div>
          </details>
        ))}
      </div>

      <h3 className="info-item-title" style={{ margin: '16px 0 8px' }}>
        Quickstart with curl
      </h3>
      <pre className="code-block">{CURL_QUICKSTART}</pre>
    </article>
  );
}
