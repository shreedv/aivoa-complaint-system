from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas
from app.agent.graph import run_assistant_workflow
from app.agent.file_parser import extract_text_from_upload

router = APIRouter(prefix="/api/ai", tags=["ai"])


def _existing_complaints_dicts(db: Session):
    rows = db.query(models.Complaint).all()
    return [
        {"batch_lot_number": r.batch_lot_number, "product_name": r.product_name}
        for r in rows
    ]


def _format_result(result: dict) -> dict:
    """Shape the LangGraph output for the frontend: the merged form fields to
    render, the AI Co-Pilot risk assessment, and the conversational reply."""
    return {
        "patch": result.get("patch", {}),
        "merged_form": result.get("merged_form", {}),
        "risk_assessment": {
            "severity": result.get("risk_severity") or None,
            "priority": result.get("risk_priority") or None,
            "next_action": result.get("risk_next_action") or None,
            "reasoning": result.get("risk_reasoning") or None,
        },
        "ai_completeness_notes": result.get("completeness_notes"),
        "ai_duplicate_flag": result.get("duplicate_flag"),
        "ai_root_cause_suggestion": result.get("root_cause_suggestion"),
        "ai_summary": result.get("summary"),
        "reply": result.get("reply"),
        "error": result.get("error"),
    }


@router.post("/assistant-message")
def assistant_message(payload: schemas.AssistantMessageRequest, db: Session = Depends(get_db)):
    """Handles BOTH the 'Log Complaint' and 'Edit Complaint' tools from the
    demo video — the same natural-language box, routed by whether the form
    is empty (log) or already has data (edit). The LangGraph workflow always
    merges onto current_form, so callers don't need to distinguish."""
    result = run_assistant_workflow(
        message=payload.message,
        current_form=payload.current_form or {},
        existing_complaints=_existing_complaints_dicts(db),
    )
    return _format_result(result)


@router.post("/extract-file")
async def extract_from_file(
    file: UploadFile = File(...),
    current_form: str = "{}",
    db: Session = Depends(get_db),
):
    """Document Extraction tool — same workflow, message = document text."""
    import json as _json

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 10MB limit")

    text = extract_text_from_upload(file.filename, content)
    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract any text from the file")

    try:
        parsed_current_form = _json.loads(current_form)
    except _json.JSONDecodeError:
        parsed_current_form = {}

    result = run_assistant_workflow(
        message=text,
        current_form=parsed_current_form,
        existing_complaints=_existing_complaints_dicts(db),
    )
    return _format_result(result)
