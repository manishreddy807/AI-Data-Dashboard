import json
import asyncio
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from app.models.schemas import AnalysisRequest, QARequest
from app.services import ai_service
from app import store

router = APIRouter()

PROVIDER_CONFIGS = ai_service.PROVIDER_CONFIGS


@router.get("/providers")
def get_providers():
    return {
        provider: {"models": cfg["models"]}
        for provider, cfg in PROVIDER_CONFIGS.items()
    }


def _build_df_info(session_id: str) -> dict:
    session = store.sessions.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    df = session["df"]
    numeric_cols = df.select_dtypes(include=["number"]).columns.tolist()
    categorical_cols = df.select_dtypes(include=["object", "category"]).columns.tolist()
    return {
        "rows": len(df),
        "column_names": df.columns.tolist(),
        "numeric_cols": numeric_cols,
        "categorical_cols": categorical_cols,
        "stats_str": df.describe().to_string(),
        "sample_str": df.head(5).to_string(),
    }


async def _stream_result(result_fn, *args):
    """Run a blocking crew task in a thread and stream the result via SSE."""
    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, lambda: result_fn(*args))

    # Stream word by word for a typewriter feel
    words = result.split(" ")
    for i, word in enumerate(words):
        chunk = word + (" " if i < len(words) - 1 else "")
        yield f"data: {json.dumps({'type': 'chunk', 'content': chunk})}\n\n"
        await asyncio.sleep(0.02)

    yield f"data: {json.dumps({'type': 'done'})}\n\n"


@router.post("/analysis/analyze")
async def analyze(req: AnalysisRequest):
    df_info = _build_df_info(req.session_id)
    return StreamingResponse(
        _stream_result(
            ai_service.run_analysis,
            df_info, req.analysis_type, req.custom_prompt or "",
            req.provider, req.model, req.api_key,
        ),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/analysis/ask")
async def ask(req: QARequest):
    df_info = _build_df_info(req.session_id)
    return StreamingResponse(
        _stream_result(
            ai_service.run_qa,
            df_info, req.question, req.provider, req.model, req.api_key,
        ),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
