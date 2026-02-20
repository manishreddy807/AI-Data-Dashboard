from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import upload, analysis, data, speech

app = FastAPI(title="AI Data Analysis Dashboard API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router, prefix="/api", tags=["upload"])
app.include_router(analysis.router, prefix="/api", tags=["analysis"])
app.include_router(data.router, prefix="/api", tags=["data"])
app.include_router(speech.router, prefix="/api", tags=["speech"])


@app.get("/")
def root():
    return {"message": "AI Data Analysis Dashboard API is running."}
