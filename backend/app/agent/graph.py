"""
LangGraph workflow for the AIVOA Co-Pilot AI assistant.

Per the demo video, the assistant is used for THREE things, all funneled
through this same workflow:
  1. Log Complaint  — a fresh natural-language prompt describing a complaint
     ("Apollo Pharmacy reported discolored capsules in Amoxicillin 500mg...")
  2. Edit Complaint  — a short natural-language correction on top of an
     already-partially-filled form ("sorry, the batch number is BMX24602 and
     affected quantity is 48 capsules")
  3. Document Extraction — the same thing, but the "message" is text pulled
     out of an uploaded PDF/DOCX/email.

In all three cases we pass the CURRENT form state alongside the new message.
The extraction node returns a PATCH (only the fields the message actually
mentions/implies) which we merge onto the current form — so an edit updates
just the fields it talks about and leaves everything else untouched, and a
fresh log fills out a mostly-empty form. The reasoning nodes (risk
assessment, completeness, duplicate check, root cause, summary) then run
against the *merged* form so the AI Co-Pilot Risk Assessment always reflects
the full, current picture — not just the latest message.

Flow:
  (current_form, message) ──▶ extract_patch ──▶ merge
        ──▶ completeness_check ──▶ risk_assessment ──▶ duplicate_detection
        ──▶ root_cause_suggestion ──▶ summarize ──▶ END
"""
from typing import TypedDict, Optional, List, Dict, Any
from langgraph.graph import StateGraph, END
from app.agent.groq_client import call_groq_json, call_groq

FORM_FIELDS = [
    "complaint_source", "customer_name", "product_name",
    "product_strength_grade", "batch_lot_number", "manufacturing_date",
    "expiry_date", "quantity_affected", "complaint_type", "complaint_date",
    "detailed_description",
]


class ComplaintState(TypedDict, total=False):
    message: str
    current_form: Dict[str, Any]
    existing_complaints: List[Dict[str, Any]]
    patch: Dict[str, Any]
    merged_form: Dict[str, Any]
    completeness_notes: str
    risk_severity: str
    risk_priority: str
    risk_next_action: str
    risk_reasoning: str
    duplicate_flag: str
    root_cause_suggestion: str
    summary: str
    reply: str
    error: Optional[str]


PATCH_SYSTEM = f"""You are a data-entry assistant embedded in a pharmaceutical
(API/FDF) Customer Complaint Management System. You will be given the CURRENT
state of a complaint form (JSON, possibly empty or partially filled) and a
NEW message from a QA user. The message is either:
  (a) a full complaint report (initial log), or
  (b) a short follow-up correction/edit on specific fields.

Return ONLY a JSON object — a PATCH — containing exactly the fields below
that the NEW message mentions or clearly implies a value for. OMIT any key
the message does not address; do not repeat old values and do not guess.

Allowed keys: {", ".join(FORM_FIELDS)}

Rules:
- quantity_affected must be a plain number if present (e.g. 48, 50).
- Dates normalized to YYYY-MM-DD when possible.
- If the message is just a question with no complaint data, return {{}}.
"""


def extract_patch(state: ComplaintState) -> ComplaintState:
    try:
        patch = call_groq_json(
            prompt=(
                f"CURRENT FORM STATE:\n{state.get('current_form', {})}\n\n"
                f"NEW MESSAGE:\n{state['message']}"
            ),
            system=PATCH_SYSTEM,
        )
        patch = {k: v for k, v in patch.items() if k in FORM_FIELDS and v not in (None, "", "null")}
        state["patch"] = patch
    except Exception as e:
        state["patch"] = {}
        state["error"] = f"extract_patch failed: {e}"

    merged = dict(state.get("current_form") or {})
    merged.update(state["patch"])
    state["merged_form"] = merged
    return state


def completeness_check(state: ComplaintState) -> ComplaintState:
    required = ["customer_name", "product_name", "batch_lot_number", "complaint_type", "detailed_description"]
    merged = state.get("merged_form", {})
    missing = [f for f in required if not merged.get(f)]
    state["completeness_notes"] = (
        "All mandatory fields captured." if not missing
        else "Missing required fields: " + ", ".join(missing) + ". Ask the customer/reporter for these before triage."
    )
    return state


def risk_assessment(state: ComplaintState) -> ComplaintState:
    merged = state.get("merged_form", {})
    if not merged.get("product_name") and not merged.get("detailed_description"):
        # Not enough to reason about yet.
        state["risk_severity"] = ""
        state["risk_priority"] = ""
        state["risk_next_action"] = ""
        state["risk_reasoning"] = ""
        return state
    try:
        result = call_groq_json(
            prompt=(
                "Given this pharmaceutical customer complaint, produce a risk "
                "assessment as JSON with exactly these keys: "
                '{"severity": "Critical|Major|Minor", "priority": "High|Medium|Low", '
                '"next_action": "one short recommended next step, e.g. \'Route to QA investigation and issue replacement\'", '
                '"reasoning": "1-2 sentence justification"}.\n\n'
                f"Complaint data: {merged}"
            ),
            system=(
                "You are a pharma QA risk assessor. Critical = potential patient "
                "safety/GMP impact (contamination, wrong product, efficacy "
                "failure, dosage error). Major = quality defect without direct "
                "safety impact (packaging defect, discoloration, labeling "
                "error). Minor = cosmetic or non-quality issue (delivery delay)."
            ),
        )
        state["risk_severity"] = result.get("severity", "")
        state["risk_priority"] = result.get("priority", "")
        state["risk_next_action"] = result.get("next_action", "")
        state["risk_reasoning"] = result.get("reasoning", "")
    except Exception as e:
        state["risk_severity"] = ""
        state["risk_priority"] = ""
        state["risk_next_action"] = "Unavailable (AI service unreachable)"
        state["risk_reasoning"] = ""
        state["error"] = state.get("error", "") + f" | risk_assessment failed: {e}"
    return state


def duplicate_detection(state: ComplaintState) -> ComplaintState:
    merged = state.get("merged_form", {})
    existing = state.get("existing_complaints", [])
    batch = (merged.get("batch_lot_number") or "").strip().lower()
    product = (merged.get("product_name") or "").strip().lower()
    matches = [
        c for c in existing
        if batch and product
        and (c.get("batch_lot_number") or "").strip().lower() == batch
        and (c.get("product_name") or "").strip().lower() == product
    ]
    state["duplicate_flag"] = (
        f"Possible duplicate of {len(matches)} existing complaint(s) with the same product/batch."
        if matches else "No duplicates found."
    )
    return state


def root_cause_suggestion(state: ComplaintState) -> ComplaintState:
    merged = state.get("merged_form", {})
    if not merged.get("detailed_description") and not merged.get("complaint_type"):
        state["root_cause_suggestion"] = ""
        return state
    try:
        state["root_cause_suggestion"] = call_groq(
            prompt=f"Suggest 2-3 likely root cause hypotheses a QA investigator should check first for this complaint:\n\n{merged}",
            system="You are a pharmaceutical QA/CAPA investigator. Be concise, bullet points only.",
        )
    except Exception as e:
        state["root_cause_suggestion"] = "Unavailable (AI service unreachable)."
        state["error"] = state.get("error", "") + f" | root_cause failed: {e}"
    return state


def summarize(state: ComplaintState) -> ComplaintState:
    merged = state.get("merged_form", {})
    if not merged.get("product_name") and not merged.get("detailed_description"):
        state["summary"] = ""
        state["reply"] = "Got it — go ahead and describe the complaint (e.g. pharmacy name, product, what went wrong) and I'll fill the form in."
        return state
    try:
        state["summary"] = call_groq(
            prompt=f"Write a 2-3 sentence executive summary of this complaint for a QA dashboard:\n\n{merged}",
            system="You are a concise QA report writer.",
        )
    except Exception as e:
        state["summary"] = "Unavailable (AI service unreachable)."
        state["error"] = state.get("error", "") + f" | summarize failed: {e}"

    changed_fields = ", ".join(state.get("patch", {}).keys()) or "no new fields"
    state["reply"] = f"Updated: {changed_fields}. Severity looks {state.get('risk_severity') or 'unclassified'} so far."
    return state


def build_graph():
    graph = StateGraph(ComplaintState)
    graph.add_node("extract_patch", extract_patch)
    graph.add_node("completeness_check", completeness_check)
    graph.add_node("risk_assessment", risk_assessment)
    graph.add_node("duplicate_detection", duplicate_detection)
    graph.add_node("root_cause", root_cause_suggestion)
    graph.add_node("summarize", summarize)

    graph.set_entry_point("extract_patch")
    graph.add_edge("extract_patch", "completeness_check")
    graph.add_edge("completeness_check", "risk_assessment")
    graph.add_edge("risk_assessment", "duplicate_detection")
    graph.add_edge("duplicate_detection", "root_cause")
    graph.add_edge("root_cause", "summarize")
    graph.add_edge("summarize", END)

    return graph.compile()


complaint_graph = build_graph()


def run_assistant_workflow(
    message: str,
    current_form: Optional[Dict[str, Any]] = None,
    existing_complaints: Optional[List[Dict[str, Any]]] = None,
) -> ComplaintState:
    initial_state: ComplaintState = {
        "message": message,
        "current_form": current_form or {},
        "existing_complaints": existing_complaints or [],
    }
    return complaint_graph.invoke(initial_state)
