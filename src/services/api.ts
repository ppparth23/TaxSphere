import { AccountPersona, FinancialYear, Form16Upload, TaxSphereState } from '../types/finance';

const STATE_KEY_PREFIX = 'taxsphere_financial_state_v2_';
const AUTH_SESSION_KEY = 'taxsphere_session_v2';

export interface UserSession {
  signedIn: boolean;
  persona: AccountPersona;
  email: string;
  fullName: string;
  isDemoAccount: boolean;
}

export const storageApi = {
  loadState(persona: AccountPersona): TaxSphereState | null {
    try {
      const raw = localStorage.getItem(`${STATE_KEY_PREFIX}${persona}`);
      if (!raw) return null;
      return JSON.parse(raw) as TaxSphereState;
    } catch {
      return null;
    }
  },

  saveState(persona: AccountPersona, state: TaxSphereState): void {
    try {
      localStorage.setItem(`${STATE_KEY_PREFIX}${persona}`, JSON.stringify(state));
    } catch {
      // ignore storage quota errors gracefully
    }
  },

  clearState(persona: AccountPersona): void {
    try {
      localStorage.removeItem(`${STATE_KEY_PREFIX}${persona}`);
    } catch {
      // ignore
    }
  },

  loadSession(): UserSession | null {
    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as UserSession;
    } catch {
      return null;
    }
  },

  saveSession(session: UserSession): void {
    try {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }
  },
};

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiChatResponse {
  reply: string;
  advisoryNotice: string;
}

export const backendApi = {
  async sendAiMessage(params: {
    message: string;
    history: AiChatMessage[];
    includeContext: boolean;
    financialContext: Record<string, unknown>;
  }): Promise<AiChatResponse> {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = (await res.json().catch(() => ({}))) as Partial<AiChatResponse> & {
      error?: string;
    };

    if (!res.ok) {
      throw new Error(data.error || `AI request failed (${res.status})`);
    }

    return {
      reply: data.reply || '',
      advisoryNotice:
        data.advisoryNotice ||
        'Advisory insight based on TaxSphere deterministic calculations.',
    };
  },

  async validateForm16Upload(params: {
    fileName: string;
    fileSize: number;
    mimeType: string;
    financialYear: FinancialYear;
  }): Promise<Form16Upload> {
    const res = await fetch('/api/documents/form16-validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = (await res.json().catch(() => ({}))) as Partial<Form16Upload> & {
      error?: string;
    };

    if (!res.ok) {
      throw new Error(data.error || 'Could not validate uploaded document.');
    }

    return data as Form16Upload;
  },
};
