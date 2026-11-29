import axios from 'axios';
import { showGlobalToast } from '../context/ToastContext';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 45000,
});

/**
 * Global response interceptor:
 * - Unifies error messages from standardized backend envelopes ({ status, status_code, message, error })
 * - Shows global toast alerts on critical network failure or server 500 errors
 * - Enriches error objects with `formattedMessage` and `statusCode`
 */
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    let message = 'An unexpected network error occurred.';
    const statusCode = error.response?.status || (error.code === 'ECONNABORTED' ? 408 : 0);

    if (error.response?.data) {
      const data = error.response.data;
      message = data.message || data.error || (typeof data === 'string' ? data : message);
    } else if (error.code === 'ECONNABORTED') {
      message = 'Request timed out. The server took too long to respond.';
    } else if (error.request) {
      message = 'Unable to connect to the backend server. Please verify DevKnow is running on port 5000.';
    } else if (error.message) {
      message = error.message;
    }

    // Attach normalized properties
    error.formattedMessage = message;
    error.statusCode = statusCode;

    // Show non-blocking global toast for network loss or server 500 crashes
    if (!error.response || statusCode >= 500) {
      showGlobalToast('error', message);
    }

    return Promise.reject(error);
  }
);

/**
 * Universal error message extraction helper for React components.
 */
export const formatApiError = (err, fallbackMessage = 'An unexpected error occurred') => {
  if (!err) return fallbackMessage;
  if (typeof err === 'string') return err;
  if (err.formattedMessage) return err.formattedMessage;
  if (err.response?.data?.message) return err.response.data.message;
  if (err.response?.data?.error) return err.response.data.error;
  if (err.message) return err.message;
  return fallbackMessage;
};

export const api = {
  // ── Chat & SSE Streaming ─────────────────────────────────────────
  async sendChatStream({ query, sessionId, selectedLanguage, attachedCode, onMetadata, onToken, onDone, onError }) {
    try {
      const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          session_id: sessionId,
          selected_language: selectedLanguage,
          attached_code: attachedCode,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.message || errorData.error || `Server returned HTTP ${response.status}`;
        throw new Error(errorMessage);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      let hasFinished = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // keep last incomplete chunk

        let currentEvent = 'message';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          if (trimmed.startsWith('event:')) {
            currentEvent = trimmed.replace('event:', '').trim();
          } else if (trimmed.startsWith('data:')) {
            const dataStr = trimmed.replace('data:', '').trim();
            try {
              const dataObj = JSON.parse(dataStr);
              if (currentEvent === 'metadata' && onMetadata) {
                onMetadata(dataObj);
              } else if (currentEvent === 'token' && onToken) {
                onToken(dataObj.token);
              } else if (currentEvent === 'done' && onDone && !hasFinished) {
                hasFinished = true;
                onDone(dataObj);
              }
            } catch (err) {
              console.error('Error parsing SSE data JSON:', err, dataStr);
            }
          }
        }
      }

      if (onDone && !hasFinished) {
        hasFinished = true;
        onDone({ status: 'completed' });
      }
    } catch (err) {
      console.error('Stream failed:', err);
      if (onError) onError(err);
    }
  },

  // ── Knowledge Base Management ────────────────────────────────────
  async uploadKnowledgeBase(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post('/knowledge-base/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async uploadCodeOrDoc(file, notes = '') {
    const formData = new FormData();
    formData.append('file', file);
    if (notes) formData.append('notes', notes);
    const res = await apiClient.post('/knowledge-base/upload-code-or-doc', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async getStagingQueue(status = 'pending_review') {
    const res = await apiClient.get('/knowledge-base/staging-queue', { params: { status } });
    return res.data;
  },

  async approveStagedFunction(id, data = {}) {
    const res = await apiClient.post(`/knowledge-base/staging-queue/${id}/approve`, data);
    return res.data;
  },

  async batchApproveStaged(ids = []) {
    const res = await apiClient.post('/knowledge-base/staging-queue/batch-approve', { ids });
    return res.data;
  },

  async rejectStagedFunction(id, data = {}) {
    const res = await apiClient.post(`/knowledge-base/staging-queue/${id}/reject`, data);
    return res.data;
  },

  async getStats() {
    const res = await apiClient.get('/knowledge-base/stats');
    return res.data;
  },

  async getFiles() {
    const res = await apiClient.get('/knowledge-base/files');
    return res.data;
  },

  async reindex() {
    const res = await apiClient.post('/knowledge-base/reindex');
    return res.data;
  },

  // ── Function Search & Details ────────────────────────────────────
  async getFunctions(params = {}) {
    const res = await apiClient.get('/functions', { params });
    return res.data;
  },

  async getFunctionById(id) {
    const res = await apiClient.get(`/functions/${id}`);
    return res.data;
  },

  // ── Self-Growing Knowledge Base ──────────────────────────────────
  async saveLLMAnswer(data) {
    const res = await apiClient.post('/knowledge/save-llm-answer', data);
    return res.data;
  },

  async getLLMGenerated() {
    const res = await apiClient.get('/knowledge/llm-generated');
    return res.data;
  },

  async deleteLLMGenerated(id) {
    const res = await apiClient.delete(`/knowledge/llm-generated/${id}`);
    return res.data;
  },

  // ── Codebase Ingestion ───────────────────────────────────────────
  async uploadCodebase(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post('/codebase/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000, // Allow extra time for large archives
    });
    return res.data;
  },

  async getCodebaseJobStatus(jobId) {
    const res = await apiClient.get(`/codebase/status/${jobId}`);
    return res.data;
  },

  async pickLocalFolder() {
    const res = await apiClient.post('/codebase/pick-folder');
    return res.data;
  },

  async scanLocalCodebase(folderPath, userInstructions = '') {
    const res = await apiClient.post('/codebase/scan-local', {
      folder_path: folderPath,
      user_instructions: userInstructions,
    });
    return res.data;
  },

  async uploadFolderFiles(files, userInstructions = '', folderName = 'Local_Folder') {
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }
    formData.append('user_instructions', userInstructions);
    formData.append('folder_name', folderName);
    const res = await apiClient.post('/codebase/upload-folder', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return res.data;
  },

  async getCodebaseJobs(limit = 20) {
    const res = await apiClient.get('/codebase/jobs', { params: { limit } });
    return res.data;
  },

  async getCodebaseJobLog(jobId, type = 'summary') {
    const res = await apiClient.get(`/codebase/logs/${jobId}`, { params: { type } });
    return res.data;
  },

  // ── Conversations ────────────────────────────────────────────────
  async getConversations() {
    const res = await apiClient.get('/conversations');
    return res.data;
  },

  async getConversation(sessionId) {
    const res = await apiClient.get(`/conversations/${sessionId}`);
    return res.data;
  },

  async deleteConversation(sessionId) {
    const res = await apiClient.delete(`/conversations/${sessionId}`);
    return res.data;
  },
};
