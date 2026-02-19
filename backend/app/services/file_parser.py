import io
import numpy as np
import pandas as pd
import pdfplumber
from fastapi import UploadFile, HTTPException


SUPPORTED_TYPES = {
    "csv": "text/csv",
    "xlsx": "spreadsheet",
    "xls": "spreadsheet",
    "json": "json",
    "pdf": "pdf",
    "tsv": "tsv",
    "parquet": "parquet",
}


def get_extension(filename: str) -> str:
    return filename.rsplit(".", 1)[-1].lower()


async def parse_file(file: UploadFile) -> pd.DataFrame:
    ext = get_extension(file.filename)
    if ext not in SUPPORTED_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '.{ext}'. Supported: {', '.join(SUPPORTED_TYPES.keys())}",
        )

    contents = await file.read()

    if ext == "csv":
        return _parse_csv(contents)
    elif ext in ("xlsx", "xls"):
        return _parse_excel(contents, ext)
    elif ext == "json":
        return _parse_json(contents)
    elif ext == "pdf":
        return _parse_pdf(contents)
    elif ext == "tsv":
        return _parse_tsv(contents)
    elif ext == "parquet":
        return _parse_parquet(contents)


def _parse_csv(contents: bytes) -> pd.DataFrame:
    for encoding in ["utf-8", "latin-1", "cp1252", "utf-8-sig"]:
        try:
            return pd.read_csv(io.BytesIO(contents), encoding=encoding)
        except (UnicodeDecodeError, Exception) as e:
            if "codec" in str(e).lower() or "decode" in str(e).lower():
                continue
            raise HTTPException(status_code=400, detail=f"CSV parse error: {e}")
    raise HTTPException(status_code=400, detail="Could not decode CSV file.")


def _parse_excel(contents: bytes, ext: str) -> pd.DataFrame:
    engine = "openpyxl" if ext == "xlsx" else "xlrd"
    return pd.read_excel(io.BytesIO(contents), engine=engine)


def _parse_json(contents: bytes) -> pd.DataFrame:
    import json

    try:
        raw = json.loads(contents)
    except json.JSONDecodeError as e:
        # Try JSONL (newline-delimited JSON)
        try:
            lines = [json.loads(l) for l in contents.decode("utf-8").splitlines() if l.strip()]
            return pd.DataFrame(lines)
        except Exception:
            raise HTTPException(status_code=400, detail=f"Invalid JSON: {e}")

    # List of objects → standard DataFrame
    if isinstance(raw, list):
        if len(raw) == 0:
            raise HTTPException(status_code=400, detail="JSON array is empty.")
        # Flatten if items are not dicts
        if not isinstance(raw[0], dict):
            return pd.DataFrame({"value": raw})
        return pd.DataFrame(raw)

    # Dict of arrays/values → standard DataFrame
    if isinstance(raw, dict):
        # Try pandas directly first (handles {col: [values]} or {col: {index: value}})
        try:
            df = pd.read_json(io.BytesIO(contents))
            if df.empty:
                raise ValueError("empty")
            return df
        except Exception:
            pass
        # Fallback: find the first list value and use it as rows
        for key, val in raw.items():
            if isinstance(val, list) and len(val) > 0 and isinstance(val[0], dict):
                return pd.DataFrame(val)
        # Last resort: treat the whole dict as a single-row DataFrame
        return pd.DataFrame([raw])

    raise HTTPException(status_code=400, detail="Cannot convert this JSON structure to a table.")


def _parse_pdf(contents: bytes) -> pd.DataFrame:
    tables = []
    text_lines = []

    with pdfplumber.open(io.BytesIO(contents)) as pdf:
        for page in pdf.pages:
            page_tables = page.extract_tables()
            for t in page_tables:
                if t and len(t) > 1:
                    # First row as header
                    headers = [str(h).strip() if h else f"Col{i}" for i, h in enumerate(t[0])]
                    rows = [[str(c).strip() if c else "" for c in row] for row in t[1:]]
                    df = pd.DataFrame(rows, columns=headers)
                    tables.append(df)

            text = page.extract_text()
            if text:
                text_lines.extend(text.split("\n"))

    if tables:
        return pd.concat(tables, ignore_index=True)

    # Fallback: treat extracted text as rows
    lines = [l.strip() for l in text_lines if l.strip()]
    if not lines:
        raise HTTPException(status_code=400, detail="No extractable data found in PDF.")

    return pd.DataFrame({"Content": lines, "Line": range(1, len(lines) + 1)})


def _parse_tsv(contents: bytes) -> pd.DataFrame:
    for encoding in ["utf-8", "latin-1"]:
        try:
            return pd.read_csv(io.BytesIO(contents), sep="\t", encoding=encoding)
        except UnicodeDecodeError:
            continue
    raise HTTPException(status_code=400, detail="Could not decode TSV file.")


def _parse_parquet(contents: bytes) -> pd.DataFrame:
    return pd.read_parquet(io.BytesIO(contents))


def _to_native(v):
    """Convert numpy/pandas types to JSON-safe Python native types."""
    try:
        if pd.isna(v):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(v, np.integer):
        return int(v)
    if isinstance(v, np.floating):
        return float(v)
    if isinstance(v, np.bool_):
        return bool(v)
    if isinstance(v, (pd.Timestamp, np.datetime64)):
        return str(v)
    return v


def build_summary(df: pd.DataFrame) -> dict:
    numeric_cols = df.select_dtypes(include=["number"]).columns.tolist()
    categorical_cols = df.select_dtypes(include=["object", "category"]).columns.tolist()

    stats_raw = df.describe(include="all").to_dict()
    stats = {
        col: {k: _to_native(v) for k, v in vals.items()}
        for col, vals in stats_raw.items()
    }

    missing = {col: int(df[col].isnull().sum()) for col in df.columns if df[col].isnull().sum() > 0}

    sample = df.head(10).fillna("").astype(str).to_dict(orient="records")

    return {
        "numeric_cols": numeric_cols,
        "categorical_cols": categorical_cols,
        "stats": stats,
        "missing": missing,
        "sample": sample,
    }
