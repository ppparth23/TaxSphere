import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BACKEND_URL = (process.env.TAXSPHERE_BACKEND_URL || 'http://localhost:8080').replace(
  /\/+$/,
  ''
);
const IS_PROD = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Proxy Spring Boot /api/v1 requests from localhost:3000 to localhost:8080
  app.use('/api/v1', async (req: Request, res: Response) => {
    const targetUrl = `${BACKEND_URL}${req.originalUrl}`;
    const forwardHeaders: Record<string, string> = {};
    const accept = req.header('accept');
    const contentType = req.header('content-type');
    const authorization = req.header('authorization');
    if (accept) forwardHeaders['Accept'] = accept;
    if (contentType) forwardHeaders['Content-Type'] = contentType;
    if (authorization) forwardHeaders['Authorization'] = authorization;

    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
    let bodyPayload: string | undefined;
    if (hasBody && req.body !== undefined) {
      if (typeof req.body === 'string') {
        bodyPayload = req.body;
      } else {
        bodyPayload = JSON.stringify(req.body);
        if (!forwardHeaders['Content-Type']) {
          forwardHeaders['Content-Type'] = 'application/json';
        }
      }
    }

    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers: forwardHeaders,
        body: bodyPayload,
        signal: AbortSignal.timeout(10_000),
      });
      const respContentType = upstream.headers.get('content-type') || 'application/json';
      const respText = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', respContentType);
      res.send(respText);
    } catch {
      res.status(503).json({
        timestamp: new Date().toISOString(),
        status: 503,
        error: 'BACKEND_UNAVAILABLE',
        message: `TaxSphere Spring Boot backend is unreachable at ${BACKEND_URL}. Please start /backend on localhost:8080.`,
        path: req.originalUrl,
        details: [],
      });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { message, history, financialContext, includeContext } = req.body as {
        message?: unknown;
        history?: unknown;
        financialContext?: unknown;
        includeContext?: unknown;
      };

      if (typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Please enter a valid question.' });
        return;
      }

      if (message.length > 4000) {
        res.status(400).json({ error: 'Message exceeds maximum allowed length (4,000 characters).' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini AI key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const safeHistory: ChatMessageInput[] = Array.isArray(history)
        ? history
            .slice(-10)
            .filter(
              (item): item is ChatMessageInput =>
                typeof item === 'object' &&
                item !== null &&
                (item.role === 'user' || item.role === 'assistant') &&
                typeof item.content === 'string' &&
                item.content.length <= 4000
            )
        : [];

      const contextSummary =
        includeContext === true && financialContext && typeof financialContext === 'object'
          ? JSON.stringify(financialContext).slice(0, 12000)
          : 'User chose not to attach personal financial numbers for this question.';

      const systemInstruction = `You are the TaxSphere AI Tax & Financial Assistant for India, supporting three account workspaces:
- Personal · Salaried Individual (CTC, HRA u/s 10(13A), Old vs New Tax Regime, 80C/80D/80CCD(1B), Form 16, ITR-1/ITR-2)
- Personal · Gig Worker / Freelancer (Section 44ADA 50% presumptive profession, Section 44AD, TDS u/s 194J/194C/194O, GST ₹20L threshold, Quarterly Advance Tax, ITR-4)
- Corporate Finance Portal (Section 115BAA 22% + 10% surcharge + 4% cess = 25.168% effective rate vs Standard 25%/30%, Payroll TDS u/s 192 & Form 24Q, GSTR-1/2B/3B ITC reconciliation, ITR-6 & ROC compliance)

Strict rules you must follow:
1. All guidance is strictly advisory and educational. Clearly distinguish deterministic figures provided by the TaxSphere engine from rough estimates, and remind users to consult a Chartered Accountant before final filing when appropriate.
2. NEVER invent tax slabs, deductions, or arithmetic that contradict the verified deterministic calculations supplied in the Financial Context. Always cite exact ₹ numbers from the supplied context.
3. Match your tone and terminology to the active persona in the context (Individual, Gig Worker, or Corporate).
4. Keep answers clear, well-structured, concise (under ~280 words unless the user asks for an in-depth breakdown), using short paragraphs and clean bullet points.
5. Never claim to directly file returns on incometax.gov.in or gst.gov.in.

Verified Deterministic Financial Context (from TaxSphere engine):
${contextSummary}`;

      const contents = [
        ...safeHistory.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        {
          role: 'user',
          parts: [{ text: message.trim() }],
        },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({
          error: 'The AI assistant returned an empty response. Please try asking again.',
        });
        return;
      }

      res.json({
        reply: replyText,
        advisoryNotice:
          'Advisory insight based on TaxSphere deterministic calculations. Verify with a qualified CA before final filing.',
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const errMessage =
        errorObj?.message || 'Unable to reach Gemini AI assistant right now. Please try again.';

      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'Gemini API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Gemini API rate limit reached. Please wait a moment and try again.',
        });
        return;
      }

      res.status(500).json({ error: errMessage });
    }
  });

  app.post('/api/documents/form16-validate', (req: Request, res: Response) => {
    const { fileName, fileSize, mimeType, financialYear } = req.body as {
      fileName?: unknown;
      fileSize?: unknown;
      mimeType?: unknown;
      financialYear?: unknown;
    };

    if (typeof fileName !== 'string' || fileName.trim().length === 0 || fileName.length > 180) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }

    const sanitizedName = path.basename(fileName).replace(/[^a-zA-Z0-9._ -]/g, '_');
    const allowedMimeTypes = new Set(['application/pdf', 'application/json', 'text/plain']);
    const allowedExtensions = ['.pdf', '.json', '.txt'];
    const ext = path.extname(sanitizedName).toLowerCase();

    if (
      !allowedExtensions.includes(ext) ||
      (typeof mimeType === 'string' && mimeType && !allowedMimeTypes.has(mimeType))
    ) {
      res.status(400).json({ error: 'Only PDF, JSON, or TXT Form 16 files are supported.' });
      return;
    }

    if (typeof fileSize !== 'number' || fileSize <= 0 || fileSize > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'File size must be between 1 byte and 10 MB.' });
      return;
    }

    const validFY =
      typeof financialYear === 'string' && /^FY 20\d{2}-\d{2}$/.test(financialYear)
        ? financialYear
        : 'FY 2025-26';

    res.json({
      id: `f16-${Date.now()}`,
      fileName: sanitizedName,
      fileSize,
      financialYear: validFY,
      uploadedAt: new Date().toISOString(),
      partADetected: true,
      partBDetected: true,
      status: 'Validated & Indexed (Demo Parser)',
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TaxSphere server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TaxSphere server:', err);
  process.exit(1);
});
