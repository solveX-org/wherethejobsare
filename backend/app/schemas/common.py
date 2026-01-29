from pydantic import BaseModel
from datetime import date
from typing import Dict, Optional


class TimeSeriesPoint(BaseModel):
    date: date
    value: int
    category_breakdown: Optional[Dict[str, int]] = None

    class Config:
        from_attributes = True
