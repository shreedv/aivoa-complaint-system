import { useEffect, useState } from "react";
import api from "../api/client";

function formatDate(value) {
  if (!value) return "Not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function SavedComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  const loadComplaints = async () => {
    setStatus("loading");
    setError("");
    try {
      const { data } = await api.get("/api/complaints/");
      setComplaints(data);
      setStatus("succeeded");
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Unable to load complaints.");
      setStatus("failed");
    }
  };

  useEffect(() => {
    loadComplaints();
  }, []);

  return (
    <div className="panel saved-panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Saved Complaints</h2>
          <div className="panel-subtitle">Complaints stored in the PostgreSQL database</div>
        </div>
        <button className="btn-secondary" onClick={loadComplaints} disabled={status === "loading"}>
          {status === "loading" ? "Loading..." : "Refresh"}
        </button>
      </div>

      {status === "failed" && <div className="error-banner">{error}</div>}

      {status === "succeeded" && complaints.length === 0 && (
        <div className="empty-state">No complaints saved yet.</div>
      )}

      {complaints.length > 0 && (
        <div className="complaints-table-wrap">
          <table className="complaints-table">
            <thead>
              <tr>
                <th>Complaint</th>
                <th>Customer</th>
                <th>Product</th>
                <th>Batch</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Saved</th>
              </tr>
            </thead>
            <tbody>
              {complaints.map((complaint) => (
                <tr key={complaint.id}>
                  <td>
                    <div className="table-primary">#{complaint.id.slice(0, 8)}</div>
                    <div className="table-muted">{complaint.complaint_type || "Complaint"}</div>
                  </td>
                  <td>{complaint.customer_name || "Not set"}</td>
                  <td>{complaint.product_name || "Not set"}</td>
                  <td>{complaint.batch_lot_number || "Not set"}</td>
                  <td>{complaint.ai_severity || complaint.initial_severity || "Pending"}</td>
                  <td>{complaint.status || "Pending Triage"}</td>
                  <td>{formatDate(complaint.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
