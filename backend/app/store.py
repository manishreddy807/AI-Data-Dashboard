"""
In-memory session store: session_id -> {df, filename, file_type, created_at}
"""
from typing import Dict, Any
import pandas as pd

sessions: Dict[str, Dict[str, Any]] = {}
