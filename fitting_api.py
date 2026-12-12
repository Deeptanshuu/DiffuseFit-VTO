"""Local HTTP adapter. Model imports stay in app.py so the contract is testable on CPU."""

import logging
from io import BytesIO
from threading import Lock
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps

ORIGINS = ("http://127.0.0.1:3000", "http://localhost:3000")
MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 24_000_000


def read_photo(upload: UploadFile) -> Image.Image:
    raw = upload.file.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "Each photo must be 10 MB or smaller.")
    try:
        with Image.open(BytesIO(raw), formats=["JPEG", "PNG"]) as image:
            if min(image.size) < 32 or image.width * image.height > MAX_PIXELS:
                raise HTTPException(422, "Use photos at least 32 pixels on each side and up to 24 MP.")
            return ImageOps.exif_transpose(image).convert("RGB")
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(422, "Choose a readable JPG or PNG.") from exc


def create_api(generate):
    app = FastAPI(title="DiffuseFit")
    app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"])
    model_lock = Lock()

    @app.get("/api/health")
    def health():
        return {"status": "healthy", "model": "yisol/IDM-VTON"}

    @app.post("/api/tryon", response_class=Response)
    def tryon(
        request: Request,
        imgs: UploadFile = File(),
        garm_img: UploadFile = File(),
        prompt_text: str = Form("", max_length=500),
        denoise_steps: int = Form(30, ge=20, le=100),
        seed: int = Form(-1, ge=-1, le=2147483647),
        garment_category: Literal["upper_body", "lower_body", "dresses"] = Form("upper_body"),
        arm_width: Literal["dc", "hd"] = Form("dc"),
    ):
        origin = request.headers.get("origin")
        if origin and origin not in ORIGINS and origin != str(request.base_url).rstrip("/"):
            raise HTTPException(403, "Open the fitting room on localhost port 3000.")
        if not model_lock.acquire(blocking=False):
            raise HTTPException(409, "The model is busy. Try again when the current fitting finishes.")
        try:
            person = read_photo(imgs)
            garment = read_photo(garm_img)
            result, _ = generate(person, garment, prompt_text, denoise_steps, seed,
                                 garment_category, arm_width)
            output = BytesIO()
            result.save(output, "PNG")
            return Response(output.getvalue(), media_type="image/png",
                            headers={"Cache-Control": "no-store"})
        except HTTPException:
            raise
        except Exception as exc:
            logging.exception("Try-on failed")
            raise HTTPException(500, "Try-on failed. Check the model console and try another photo.") from exc
        finally:
            model_lock.release()

    return app
