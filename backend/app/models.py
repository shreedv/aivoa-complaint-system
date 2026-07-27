import uuid
from datetime import datetime
from sqlalchemy import Column, String, Text, DateTime, Float
from app.database import Base


def gen_id():
    return str(uuid.uuid4())


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(String, primary_key=True, default=gen_id)

    # 1. Origin & Customer Details
    complaint_source = Column(String, nullable=True)
    customer_name = Column(String, nullable=True)

    # 2. Product & Batch Identification
    product_name = Column(String, nullable=True)
    product_strength_grade = Column(String, nullable=True)
    batch_lot_number = Column(String, nullable=True)
    manufacturing_date = Column(String, nullable=True)
    expiry_date = Column(String, nullable=True)
    quantity_affected = Column(Float, nullable=True)

    # 3. Complaint Details
    complaint_type = Column(String, nullable=True)
    complaint_date = Column(String, nullable=True)
    detailed_description = Column(Text, nullable=True)

    # 4. Initial Assessment & Priority
    initial_severity = Column(String, nullable=True)
    priority = Column(String, nullable=True)

    # AI Co-Pilot Risk Assessment (from the assistant's reasoning, not user input)
    ai_severity = Column(String, nullable=True)
    ai_priority = Column(String, nullable=True)
    ai_next_action = Column(Text, nullable=True)
    ai_risk_reasoning = Column(Text, nullable=True)

    # Bonus AI insight fields
    ai_summary = Column(Text, nullable=True)
    ai_root_cause_suggestion = Column(Text, nullable=True)
    ai_completeness_notes = Column(Text, nullable=True)
    ai_duplicate_flag = Column(String, nullable=True)

    status = Column(String, default="Pending Triage")
    raw_source_text = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
