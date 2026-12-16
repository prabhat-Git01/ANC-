"""SoundClear backend API.

Run from the backend folder:
    uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import json
import mimetypes
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from . import deepfilter, media
from .jobs import JobManager

MAX_UPLOAD_BYTES = 250 * 1024 * 1024
AUDIO_EXTENSIONS = {".mp3", ".wav", ".m4a", ".aac", ".ogg"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm", ".mkv"}
STORAGE_DIR = Path(os.environ.get("SOUNDCLEAR_STORAGE", Path(__file__).resolve().parent.parent / "storage" / "jobs"))
CONTENT_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
}
ALLOWED_ORIGINS = os.environ.get(
    "SOUNDCLEAR_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",")

jobs = JobManager(STORAGE_DIR)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    jobs.shutdown()


app = FastAPI(title="SoundClear Engine", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in ALLOWED_ORIGINS if o.strip()],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok" if media.check_ffmpeg() else "degraded",
        "engine": "soundclear-dsp",
        "ffmpeg": media.check_ffmpeg(),
        "deepfilter": deepfilter.is_available(),
        "maxUploadBytes": MAX_UPLOAD_BYTES,
    }


@app.post("/api/jobs", status_code=202)
async def create_job(file: UploadFile = File(...), config: str = Form(...)) -> dict:
    try:
        parsed = json.loads(config)
        if not isinstance(parsed, dict):
            raise ValueError
    except ValueError as exc:
        raise HTTPException(400, "config must be a JSON object.") from exc

    name = file.filename or "upload"
    extension = Path(name).suffix.lower()
    if extension in AUDIO_EXTENSIONS:
        kind = "audio"
    elif extension in VIDEO_EXTENSIONS:
        kind = "video"
    else:
        raise HTTPException(415, f"Unsupported file type '{extension or 'none'}'.")

    job = jobs.create(name, kind, parsed, extension)
    written = 0
    try:
        with job.source.open("wb") as out:
            while chunk := await file.read(1024 * 1024):
                written += len(chunk)
                if written > MAX_UPLOAD_BYTES:
                    raise HTTPException(413, "File exceeds the 250 MB limit.")
                out.write(chunk)
        if written == 0:
            raise HTTPException(400, "Uploaded file is empty.")
    except HTTPException:
        jobs.cancel(job.id)
        raise
    finally:
        await file.close()

    jobs.start(job)
    return job.public()


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> dict:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(404, "Job not found or expired.")
    return job.public()


@app.delete("/api/jobs/{job_id}", status_code=204)
def cancel_job(job_id: str) -> None:
    if not jobs.cancel(job_id):
        raise HTTPException(404, "Job not found or expired.")


def _content_type(path: Path) -> str:
    return CONTENT_TYPES.get(path.suffix.lower()) or mimetypes.guess_type(path.name)[0] or "application/octet-stream"


def _completed_file(job_id: str, attr: str) -> Path:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(404, "Job not found or expired.")
    path = getattr(job, attr)
    if job.status != "completed" or path is None or not path.exists():
        raise HTTPException(409, "Job has not finished processing.")
    return path


@app.get("/api/jobs/{job_id}/preview")
def preview(job_id: str) -> FileResponse:
    path = _completed_file(job_id, "preview_path")
    return FileResponse(path, media_type=_content_type(path))


@app.get("/api/jobs/{job_id}/download")
def download(job_id: str) -> FileResponse:
    path = _completed_file(job_id, "output_path")
    return FileResponse(
        path,
        media_type=_content_type(path),
        filename=path.name,
    )
