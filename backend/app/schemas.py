from typing import Optional
from pydantic import BaseModel


class ComplaintBase(BaseModel):
    complaint_source: Optional[str] = None
    customer_name: Optional[str] = None
    product_name: Optional[str] = None
    product_strength_grade: Optional[str] = None
    batch_lot_number: Optional[str] = None
    manufacturing_date: Optional[str] = None
    expiry_date: Optional[str] = None
    quantity_affected: Optional[float] = None
    complaint_type: Optional[str] = None
    complaint_date: Optional[str] = None
    detailed_description: Optional[str] = None
    initial_severity: Optional[str] = None
    priority: Optional[str] = None


class ComplaintCreate(ComplaintBase):
    ai_severity: Optional[str] = None
    ai_priority: Optional[str] = None
    ai_next_action: Optional[str] = None
    ai_risk_reasoning: Optional[str] = None
    ai_summary: Optional[str] = None
    ai_root_cause_suggestion: Optional[str] = None
    ai_completeness_notes: Optional[str] = None
    ai_duplicate_flag: Optional[str] = None
    raw_source_text: Optional[str] = None


class ComplaintOut(ComplaintCreate):
    id: str
    status: str

    class Config:
        from_attributes = True


class AssistantMessageRequest(BaseModel):
    message: str
    current_form: Optional[dict] = None
