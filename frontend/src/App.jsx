import { useState } from "react";
import ComplaintForm from "./components/ComplaintForm";
import AIAssistantPanel from "./components/AIAssistantPanel";
import SavedComplaints from "./components/SavedComplaints";

export default function App() {
  const [activeView, setActiveView] = useState("intake");

  return (
    <div className="app-shell">
      <div className="app-tabs">
        <button
          className={activeView === "intake" ? "active" : ""}
          onClick={() => setActiveView("intake")}
        >
          Complaint Intake
        </button>
        <button
          className={activeView === "saved" ? "active" : ""}
          onClick={() => setActiveView("saved")}
        >
          Saved Complaints
        </button>
      </div>

      {activeView === "intake" ? (
        <div className="two-col">
          <ComplaintForm />
          <AIAssistantPanel />
        </div>
      ) : (
        <SavedComplaints />
      )}
    </div>
  );
}
