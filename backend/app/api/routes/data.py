import pandas as pd
from fastapi import APIRouter, HTTPException
from app.models.schemas import ChartRequest
from app import store

router = APIRouter()


def _get_df(session_id: str) -> pd.DataFrame:
    session = store.sessions.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found. Please re-upload your file.")
    return session["df"]


@router.get("/data/{session_id}/overview")
def get_overview(session_id: str):
    df = _get_df(session_id)
    numeric_cols = df.select_dtypes(include=["number"]).columns.tolist()

    missing = [
        {"column": col, "missing": int(df[col].isnull().sum()), "pct": round(df[col].isnull().mean() * 100, 1)}
        for col in df.columns
        if df[col].isnull().sum() > 0
    ]

    return {
        "rows": len(df),
        "columns": len(df.columns),
        "numeric_count": len(numeric_cols),
        "categorical_count": len(df.select_dtypes(include=["object", "category"]).columns),
        "missing_total": int(df.isnull().sum().sum()),
        "missing_details": missing,
        "memory_mb": round(df.memory_usage(deep=True).sum() / 1024 / 1024, 2),
    }


@router.post("/data/chart")
def get_chart_data(req: ChartRequest):
    df = _get_df(req.session_id)
    df_clean = df.fillna("")

    chart_type = req.chart_type

    try:
        if chart_type in ("Line Chart", "Bar Chart", "Area Chart", "Scatter Plot"):
            rows = df_clean[[c for c in [req.x, req.y, req.color_by, req.size_by] if c]].to_dict(orient="records")
            return {"data": rows, "x": req.x, "y": req.y, "color_by": req.color_by}

        elif chart_type == "Box Plot":
            result = []
            for val in df[req.x].dropna().unique() if req.x else [None]:
                sub = df[df[req.x] == val][req.y].dropna() if req.x else df[req.y].dropna()
                q1, median, q3 = sub.quantile(0.25), sub.quantile(0.5), sub.quantile(0.75)
                iqr = q3 - q1
                result.append({
                    "category": str(val) if val is not None else "All",
                    "min": float(sub.clip(q1 - 1.5 * iqr, q3 + 1.5 * iqr).min()),
                    "q1": float(q1), "median": float(median), "q3": float(q3),
                    "max": float(sub.clip(q1 - 1.5 * iqr, q3 + 1.5 * iqr).max()),
                })
            return {"data": result, "y": req.y}

        elif chart_type == "Histogram":
            col_data = df[req.x].dropna()
            counts, edges = pd.cut(col_data, bins=req.bins or 30, retbins=True)
            hist = counts.value_counts().sort_index()
            bins_data = [{"bin": f"{edges[i]:.1f}–{edges[i+1]:.1f}", "count": int(c)} for i, c in enumerate(hist)]
            return {"data": bins_data, "column": req.x}

        elif chart_type == "Pie Chart":
            grouped = df.groupby(req.names)[req.values].sum().reset_index()
            return {"data": grouped.rename(columns={req.names: "name", req.values: "value"}).to_dict(orient="records")}

        elif chart_type == "Heatmap":
            numeric_df = df.select_dtypes(include=["number"])
            corr = numeric_df.corr().round(2)
            return {
                "columns": corr.columns.tolist(),
                "data": [[{"x": col, "y": row, "value": corr.loc[row, col]} for col in corr.columns] for row in corr.index],
            }

    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
