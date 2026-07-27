import { useDispatch, useSelector } from "react-redux";
import { resetForm, saveComplaint } from "../store/complaintSlice";

function Field({ label, value, unit, full }) {
  return (
    <div className={`field ${full ? "full" : ""} ${value ? "ai-filled" : ""}`}>
      <label>{label}{unit ? ` (${unit})` : ""}</label>
      {label === "Detailed Complaint Description" || label === "Recommended Next Action" || label === "Reasoning" ? (
        <textarea value={value || ""} readOnly placeholder="Awaiting AI extraction..." />
      ) : (
        <input value={value || ""} readOnly placeholder="Awaiting AI extraction..." />
      )}
    </div>
  );
}

// Per the demo video: this form is populated and edited ONLY by the AI
// assistant (Log Complaint / Edit Complaint / Document Extraction tools) —
// so fields here are read-only. All the writable UI lives in AIAssistantPanel.
export default function ComplaintForm() {
  const dispatch = useDispatch();
  const form = useSelector((s) => s.complaint.form);
  const riskAssessment = useSelector((s) => s.complaint.riskAssessment);
  const saveStatus = useSelector((s) => s.complaint.saveStatus);
  const lastSavedId = useSelector((s) => s.complaint.lastSavedId);

  const statusLabel = riskAssessment.severity ? `Severity: ${riskAssessment.severity}` : "Pending Triage";

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Log Customer Complaint</h2>
          <div className="panel-subtitle">API & FDF Quality Assurance Module</div>
        </div>
        <span className="badge badge-pending">{statusLabel}</span>
      </div>

      <div className="section-label">1. Origin & Customer Details</div>
      <div className="field-grid">
        <Field label="Complaint Source" value={form.complaint_source} />
        <Field label="Customer Name" value={form.customer_name} />
      </div>

      <div className="section-label">2. Product & Batch Identification</div>
      <div className="field-grid">
        <Field label="Product Name" value={form.product_name} />
        <Field label="Product Strength/Grade" value={form.product_strength_grade} />
        <Field label="Batch/Lot Number" value={form.batch_lot_number} />
        <Field label="Manufacturing Date" value={form.manufacturing_date} />
        <Field label="Expiry Date" value={form.expiry_date} />
        <Field label="Quantity Affected" value={form.quantity_affected} unit="kg" />
      </div>

      <div className="section-label">3. Complaint Details</div>
      <div className="field-grid">
        <Field label="Complaint Type" value={form.complaint_type} />
        <Field label="Complaint Date" value={form.complaint_date} />
        <Field label="Detailed Complaint Description" value={form.detailed_description} full />
      </div>

      <div className="section-label">4. Initial Assessment & Priority</div>
      <div className="field-grid">
        <Field label="Initial Severity" value={riskAssessment.severity} />
        <Field label="Priority" value={riskAssessment.priority} />
      </div>

      <div className="form-actions">
        <button className="btn-secondary" onClick={() => dispatch(resetForm())}>
          ↺ Reset Form
        </button>
        <button
          className="btn-primary"
          disabled={saveStatus === "loading"}
          onClick={() => dispatch(saveComplaint())}
        >
          🗂 {saveStatus === "loading" ? "Saving..." : "Save Complaint"}
        </button>
      </div>
      {lastSavedId && <div className="hint">Saved complaint #{lastSavedId.slice(0, 8)}</div>}
    </div>
  );
}
