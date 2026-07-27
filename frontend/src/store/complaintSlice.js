import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../api/client";

const emptyForm = {
  complaint_source: "",
  customer_name: "",
  product_name: "",
  product_strength_grade: "",
  batch_lot_number: "",
  manufacturing_date: "",
  expiry_date: "",
  quantity_affected: "",
  complaint_type: "",
  complaint_date: "",
  detailed_description: "",
};

const emptyRiskAssessment = {
  severity: null,
  priority: null,
  next_action: null,
  reasoning: null,
};

// The single "AI Assistant" message box handles BOTH the Log Complaint tool
// (form is empty/mostly empty) and the Edit Complaint tool (form already has
// data, message is a short correction) — same endpoint, same thunk. The
// backend always merges onto the current form, so the frontend never needs
// to decide which "mode" it's in.
export const sendAssistantMessage = createAsyncThunk(
  "complaint/sendAssistantMessage",
  async (message, { getState }) => {
    const { form } = getState().complaint;
    const { data } = await api.post("/api/ai/assistant-message", {
      message,
      current_form: form,
    });
    return { message, ...data };
  }
);

export const extractFromFile = createAsyncThunk(
  "complaint/extractFromFile",
  async (file, { getState }) => {
    const { form } = getState().complaint;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("current_form", JSON.stringify(form));
    const { data } = await api.post("/api/ai/extract-file", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return { message: `📄 Uploaded document: ${file.name}`, ...data };
  }
);

export const saveComplaint = createAsyncThunk(
  "complaint/saveComplaint",
  async (_, { getState }) => {
    const { form, riskAssessment, aiFields } = getState().complaint;
    const payload = {
      ...form,
      quantity_affected: form.quantity_affected ? Number(form.quantity_affected) : null,
      ai_severity: riskAssessment.severity,
      ai_priority: riskAssessment.priority,
      ai_next_action: riskAssessment.next_action,
      ai_risk_reasoning: riskAssessment.reasoning,
      ai_summary: aiFields.ai_summary,
      ai_root_cause_suggestion: aiFields.ai_root_cause_suggestion,
      ai_completeness_notes: aiFields.ai_completeness_notes,
      ai_duplicate_flag: aiFields.ai_duplicate_flag,
    };
    const { data } = await api.post("/api/complaints/", payload);
    return data;
  }
);

const initialState = {
  form: { ...emptyForm },
  riskAssessment: { ...emptyRiskAssessment },
  aiFields: {
    ai_summary: null,
    ai_root_cause_suggestion: null,
    ai_completeness_notes: null,
    ai_duplicate_flag: null,
  },
  assistantStatus: "idle", // idle | loading | succeeded | failed
  assistantProgress: 0,
  saveStatus: "idle",
  chatHistory: [], // { role: 'user'|'assistant', text, patchedFields? }
  lastSavedId: null,
  error: null,
};

const complaintSlice = createSlice({
  name: "complaint",
  initialState,
  reducers: {
    resetForm(state) {
      state.form = { ...emptyForm };
      state.riskAssessment = { ...emptyRiskAssessment };
      state.aiFields = { ...initialState.aiFields };
      state.assistantStatus = "idle";
      state.assistantProgress = 0;
      state.chatHistory = [];
      state.lastSavedId = null;
    },
  },
  extraReducers: (builder) => {
    const handlePending = (state, action) => {
      state.assistantStatus = "loading";
      state.assistantProgress = 15;
      state.error = null;
      // Optimistically log the user's message right away.
      if (typeof action.meta.arg === "string") {
        state.chatHistory.push({ role: "user", text: action.meta.arg });
      }
    };

    const handleFulfilled = (state, action) => {
      state.assistantStatus = "succeeded";
      state.assistantProgress = 100;

      const { merged_form, risk_assessment, reply, message, ...aiFields } = action.payload;

      if (merged_form) {
        state.form = { ...state.form, ...merged_form };
      }
      if (risk_assessment) {
        state.riskAssessment = { ...state.riskAssessment, ...risk_assessment };
      }
      state.aiFields = {
        ai_summary: aiFields.ai_summary,
        ai_root_cause_suggestion: aiFields.ai_root_cause_suggestion,
        ai_completeness_notes: aiFields.ai_completeness_notes,
        ai_duplicate_flag: aiFields.ai_duplicate_flag,
      };

      // If the message was a file upload, log a synthetic user turn too.
      if (message && message.startsWith("📄")) {
        state.chatHistory.push({ role: "user", text: message });
      }
      state.chatHistory.push({ role: "assistant", text: reply || "Done." });
    };

    const handleRejected = (state, action) => {
      state.assistantStatus = "failed";
      state.error = action.error.message;
      state.chatHistory.push({ role: "assistant", text: "Sorry — something went wrong processing that. Please try again." });
    };

    builder
      .addCase(sendAssistantMessage.pending, handlePending)
      .addCase(sendAssistantMessage.fulfilled, handleFulfilled)
      .addCase(sendAssistantMessage.rejected, handleRejected)
      .addCase(extractFromFile.pending, (state) => {
        state.assistantStatus = "loading";
        state.assistantProgress = 10;
        state.error = null;
      })
      .addCase(extractFromFile.fulfilled, handleFulfilled)
      .addCase(extractFromFile.rejected, handleRejected)
      .addCase(saveComplaint.pending, (state) => {
        state.saveStatus = "loading";
      })
      .addCase(saveComplaint.fulfilled, (state, action) => {
        state.saveStatus = "succeeded";
        state.lastSavedId = action.payload.id;
      })
      .addCase(saveComplaint.rejected, (state) => {
        state.saveStatus = "failed";
      });
  },
});

export const { resetForm } = complaintSlice.actions;
export default complaintSlice.reducer;
