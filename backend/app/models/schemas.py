from pydantic import BaseModel
from typing import Any, Dict, List, Optional


class UploadResponse(BaseModel):
    session_id: str
    filename: str
    file_type: str
    rows: int
    columns: int
    column_names: List[str]
    dtypes: Dict[str, str]
    sample: List[Dict[str, Any]]
    stats: Dict[str, Any]
    missing: Dict[str, int]
    numeric_cols: List[str]
    categorical_cols: List[str]


class ChartRequest(BaseModel):
    session_id: str
    chart_type: str
    x: Optional[str] = None
    y: Optional[str] = None
    color_by: Optional[str] = None
    size_by: Optional[str] = None
    names: Optional[str] = None
    values: Optional[str] = None
    bins: Optional[int] = 30


class AnalysisRequest(BaseModel):
    session_id: str
    analysis_type: str
    custom_prompt: Optional[str] = None
    provider: str = "Google Gemini"
    model: str = "gemini/gemini-2.5-flash"
    api_key: str = ""


class QARequest(BaseModel):
    session_id: str
    question: str
    provider: str = "Google Gemini"
    model: str = "gemini/gemini-2.5-flash"
    api_key: str = ""


class TTSRequest(BaseModel):
    text: str
    api_key: str
    voice: str = "alloy"
