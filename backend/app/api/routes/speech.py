from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import Response
from openai import OpenAI
from app.models.schemas import TTSRequest

router = APIRouter()


@router.post("/speech/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),
    api_key: str = Form(...),
):
    if not api_key:
        raise HTTPException(status_code=400, detail="OpenAI API key required for speech transcription")

    client = OpenAI(api_key=api_key)
    audio_bytes = await audio.read()

    try:
        transcript = client.audio.transcriptions.create(
            model="whisper-1",
            file=(audio.filename or "recording.webm", audio_bytes, audio.content_type or "audio/webm"),
        )
        return {"text": transcript.text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")


@router.post("/speech/synthesize")
async def synthesize_speech(request: TTSRequest):
    if not request.api_key:
        raise HTTPException(status_code=400, detail="OpenAI API key required for text-to-speech")

    # Strip to OpenAI TTS character limit
    text = request.text[:4096]

    client = OpenAI(api_key=request.api_key)

    try:
        response = client.audio.speech.create(
            model="tts-1",
            voice=request.voice,
            input=text,
        )
        return Response(
            content=response.content,
            media_type="audio/mpeg",
            headers={"Content-Disposition": "inline; filename=speech.mp3"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Speech synthesis failed: {str(e)}")
