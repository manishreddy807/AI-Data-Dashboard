import uuid
import pandas as pd
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.services.file_parser import parse_file, build_summary, get_extension
from app.models.schemas import UploadResponse
from app import store

router = APIRouter()


@router.post("/upload", response_model=UploadResponse)
async def upload_file(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    df = await parse_file(file)

    session_id = str(uuid.uuid4())
    store.sessions[session_id] = {
        "df": df,
        "filename": file.filename,
        "file_type": get_extension(file.filename),
    }

    summary = build_summary(df)

    return UploadResponse(
        session_id=session_id,
        filename=file.filename,
        file_type=get_extension(file.filename),
        rows=len(df),
        columns=len(df.columns),
        column_names=df.columns.tolist(),
        dtypes={col: str(dtype) for col, dtype in df.dtypes.items()},
        sample=summary["sample"],
        stats=summary["stats"],
        missing=summary["missing"],
        numeric_cols=summary["numeric_cols"],
        categorical_cols=summary["categorical_cols"],
    )


@router.delete("/session/{session_id}")
def delete_session(session_id: str):
    store.sessions.pop(session_id, None)
    return {"message": "Session cleared"}
