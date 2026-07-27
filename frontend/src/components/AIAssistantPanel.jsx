import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { sendAssistantMessage, extractFromFile } from "../store/complaintSlice";

function riskClass(severity) {
  if (!severity) return "";
  const r = severity.toLowerCase();
  if (r.startsWith("critical")) return "risk-critical";
  if (r.startsWith("major")) return "risk-major";
  return "risk-minor";
}

// This panel implements all THREE mandatory AI tools from the demo video:
//   1. Log Complaint  — type a fresh complaint description below
//   2. Edit Complaint  — type a short correction, e.g. "the batch number is X"
//   3. Document Extraction — drag/drop or browse a PDF/DOCX/TXT/EML
// All three hit the same backend workflow, which merges onto the current
// form so edits never wipe out previously-captured fields.
export default function AIAssistantPanel() {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const [messageInput, setMessageInput] = useState("");
  const [pasteInput, setPasteInput] = useState("");

  const { assistantStatus, assistantProgress, aiFields, riskAssessment, chatHistory } =
    useSelector((s) => s.complaint);

  const handleFile = (file) => {
    if (!file) return;
    dispatch(extractFromFile(file));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleSend = () => {
    if (!messageInput.trim()) return;
    dispatch(sendAssistantMessage(messageInput));
    setMessageInput("");
  };

  const handlePasteSubmit = () => {
    if (!pasteInput.trim()) return;
    dispatch(sendAssistantMessage(pasteInput));
    setPasteInput("");
  };

  const isLoading = assistantStatus === "loading";

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">AI Complaint Intake Assistant</h2>
          <div className="panel-subtitle">Drag, paste, or type a complaint and I will extract the details.</div>
        </div>
        <span className="badge badge-beta">BETA</span>
      </div>

      <div
        className="dropzone"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        ⬆️ Drag &amp; drop complaint document here <br />
        or <strong>click to browse</strong>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt,.eml"
          hidden
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>
      <div className="divider-or">OR</div>
      <div className="paste-area">
        <textarea
          value={pasteInput}
          onChange={(e) => setPasteInput(e.target.value)}
          placeholder="Paste complaint text / email here"
        />
        <button
          className="btn-secondary paste-btn"
          onClick={handlePasteSubmit}
          disabled={isLoading || !pasteInput.trim()}
        >
          Paste Complaint Text / Email
        </button>
      </div>
      <div className="supported-formats">
        Supported formats: PDF, DOCX, TXT, EML · Max file size: 10MB
      </div>

      {(isLoading || assistantStatus === "succeeded") && (
        <>
          <div className="section-title">Extraction Progress</div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${assistantProgress}%` }} />
          </div>
          <div className="progress-description">
            {isLoading
              ? "Analyzing document content and extracting key details... Please wait, this may take a few moments."
              : "Analysis complete. The form has been updated with the latest extracted information."}
          </div>
        </>
      )}

      <div className="section-title">Conversation</div>

      {chatHistory.length === 0 && (
        <div className="ai-message">
          🤖
          <span>
            Tell me about the complaint — e.g. "Apollo Pharmacy reported
            discolored capsules in Amoxicillin 500mg" — or upload a document.
            You can also send follow-up corrections like "the batch number is
            BMX24602 and affected quantity is 48 capsules."
          </span>
        </div>
      )}

      {chatHistory.map((turn, i) =>
        turn.role === "user" ? (
          <div className="ai-message" key={i} style={{ background: "#f1f3f6" }}>
            🧑 <span>{turn.text}</span>
          </div>
        ) : (
          <div className="ai-message" key={i}>
            🤖 <span>{turn.text}</span>
          </div>
        )
      )}

      {assistantStatus === "succeeded" && (
        <>
          {riskAssessment.severity && (
            <div className={`ai-insight ${riskClass(riskAssessment.severity)}`}>
              <span className="k">AI Co-Pilot Risk Assessment</span>
              Severity: {riskAssessment.severity} · Priority: {riskAssessment.priority}
              {riskAssessment.next_action && <><br />Next action: {riskAssessment.next_action}</>}
              {riskAssessment.reasoning && <><br />{riskAssessment.reasoning}</>}
            </div>
          )}
          {aiFields.ai_completeness_notes && (
            <div className="ai-insight">
              <span className="k">Completeness Check</span>
              {aiFields.ai_completeness_notes}
            </div>
          )}
          {aiFields.ai_duplicate_flag && (
            <div className="ai-insight">
              <span className="k">Duplicate Complaint Detection</span>
              {aiFields.ai_duplicate_flag}
            </div>
          )}
          {aiFields.ai_root_cause_suggestion && (
            <div className="ai-insight">
              <span className="k">Root Cause Recommendation</span>
              {aiFields.ai_root_cause_suggestion}
            </div>
          )}
          {aiFields.ai_summary && (
            <div className="ai-insight">
              <span className="k">Complaint Summary</span>
              {aiFields.ai_summary}
            </div>
          )}
        </>
      )}

      <div className="assistant-note">
        Upload a complaint document or paste text above.
        I will automatically extract the details and populate the form for you.
      </div>
      <div className="chat-input">
        <input
          placeholder="Ask me anything about this complaint..."
          value={messageInput}
          onChange={(e) => setMessageInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
        />
        <button className="btn-primary" onClick={handleSend} disabled={isLoading || !messageInput.trim()}>
          ➤
        </button>
      </div>
      <div className="disclaimer">AI responses may contain errors. Please verify information.</div>
    </div>
  );
}
