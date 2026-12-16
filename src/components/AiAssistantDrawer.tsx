import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Bot,
  CheckSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { AiChatMessage, backendApi } from '../services/api';
import { AccountPersona } from '../types/finance';
import { EASE_PREMIUM } from './MotionPrimitives';

const PROMPTS_BY_PERSONA: Record<AccountPersona, string[]> = {
  individual: [
    'Compare my Old vs New Tax Regime and explain why one saves more',
    'How much remaining deduction limit do I have under 80C, 80D, and 80CCD(1B)?',
    'Break down my salary TDS and Form 16 Part B structure',
    'Review my investment portfolio diversification and unrealized vs realized gains',
  ],
  gig: [
    'Explain how Section 44ADA (50% presumptive) lowers my tax vs actual expenses',
    'Am I approaching the ₹20 Lakh GST registration threshold?',
    'Explain my TDS credits u/s 194J / 194O and 15 March Advance Tax schedule',
    'Should I choose Old or New Regime alongside Section 44ADA?',
  ],
  corporate: [
    'Compare Section 115BAA (25.17%) vs Standard 25% corporate tax for our profit',
    'Review our quarterly GST Output vs Input Tax Credit (ITC) net payable',
    'Summarize our monthly payroll TDS u/s 192 and Form 24Q compliance',
    'What statutory deadlines apply for ITR-6, Tax Audit, and ROC filings?',
  ],
};

export const AiAssistantDrawer: React.FC = () => {
  const { isAiDrawerOpen, closeAiDrawer, aiInitialPrompt, buildAiFinancialContext, state } =
    useFinance();

  const greetingForPersona = () =>
    state.persona === 'corporate'
      ? `Hello ${state.profile.fullName.split(' ')[0]} — I'm your TaxSphere Corporate AI Advisor for ${state.corporate.companyName}. Ask about Section 115BAA, GST ITC reconciliation, payroll TDS u/s 192, or ITR-6 compliance.`
      : state.persona === 'gig'
      ? `Hello ${state.profile.fullName.split(' ')[0]} — I'm your TaxSphere Gig & Freelance AI Advisor. Ask about Section 44ADA 50% presumptive taxation, client TDS u/s 194J/194O, GST ₹20L threshold, or quarterly advance tax.`
      : `Hello ${state.profile.fullName.split(' ')[0]} — I'm your TaxSphere AI Tax Assistant. I can help explain your deterministic tax calculations for ${state.selectedFY}, compare Old vs New regimes, spot remaining deductions, or clarify Form 16.`;

  const [messages, setMessages] = useState<AiChatMessage[]>([
    { role: 'assistant', content: greetingForPersona() },
  ]);
  const [input, setInput] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages([{ role: 'assistant', content: greetingForPersona() }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.persona, state.selectedFY]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const nextHistory: AiChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const response = await backendApi.sendAiMessage({
        message: trimmed,
        history: messages.slice(-8),
        includeContext,
        financialContext: includeContext ? buildAiFinancialContext() : {},
      });

      setMessages((prev) => [...prev, { role: 'assistant', content: response.reply }]);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Unable to reach AI assistant.';
      setErrorMsg(errText);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAiDrawerOpen && aiInitialPrompt) {
      void sendMessage(aiInitialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAiDrawerOpen, aiInitialPrompt]);

  const quickPrompts = PROMPTS_BY_PERSONA[state.persona];

  return (
    <AnimatePresence>
      {isAiDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/50 backdrop-blur-md no-print"
          onClick={closeAiDrawer}
        >
          <motion.aside
            initial={{ opacity: 0, x: 44, y: 24 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 36, y: 24 }}
            transition={{ duration: 0.3, ease: EASE_PREMIUM }}
            className="w-full sm:max-w-lg h-[90dvh] sm:h-full rounded-t-[30px] sm:rounded-none glass-card border-t sm:border-t-0 sm:border-l border-white/75 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            aria-label="AI Tax Assistant"
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden pt-2.5 flex justify-center bg-white/40">
              <span className="w-10 h-1 rounded-full bg-black/20" />
            </div>

            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-black/10 bg-white/45 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full glass-pill-active flex items-center justify-center text-[#F4D3A1] shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#141316] font-display truncate">
                    AI Tax Advisor
                  </h2>
                  <p className="text-xs text-[#524C48] truncate">
                    Advisory only · {state.selectedFY}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setMessages([{ role: 'assistant', content: greetingForPersona() }])}
                  title="Reset chat"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[#524C48] hover:text-[#141316] hover:bg-white/60 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={closeAiDrawer}
                  aria-label="Close AI assistant"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[#524C48] hover:text-[#141316] hover:bg-white/60 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            {/* Context Privacy Toggle */}
            <div className="px-5 sm:px-6 py-2.5 bg-white/35 border-b border-black/8 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIncludeContext((v) => !v)}
                className="flex items-center gap-2 text-xs font-semibold text-[#141316] cursor-pointer min-h-[36px]"
              >
                {includeContext ? (
                  <CheckSquare className="w-4 h-4 text-[#141316]" />
                ) : (
                  <Square className="w-4 h-4 text-[#6B645F]" />
                )}
                <span>Share verified {state.selectedFY} snapshot as context</span>
              </button>
              <span className="text-[11px] text-[#524C48] flex items-center gap-1 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                Server API
              </span>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
              {messages.map((msg, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.22, ease: EASE_PREMIUM }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'glass-pill-active text-white rounded-br-md shadow-md'
                        : 'glass-subcard text-[#141316] rounded-bl-md shadow-xs'
                    }`}
                  >
                    {msg.content}
                  </div>
                </motion.div>
              ))}

              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-start"
                >
                  <div className="rounded-2xl rounded-bl-md glass-subcard px-4 py-3 text-xs text-[#524C48] flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#B46927] animate-bounce" />
                    <span>Analyzing deterministic tax &amp; financial records...</span>
                  </div>
                </motion.div>
              )}

              {errorMsg && (
                <div className="rounded-2xl bg-rose-50/90 backdrop-blur-md border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    <p className="font-semibold">Assistant Request Notice</p>
                    <p className="mt-0.5">{errorMsg}</p>
                  </div>
                </div>
              )}

              {messages.length <= 2 && !isLoading && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-[#524C48]">Suggested prompts for this role</p>
                  <div className="flex flex-col gap-2">
                    {quickPrompts.map((q) => (
                      <motion.button
                        key={q}
                        type="button"
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => void sendMessage(q)}
                        className="text-left text-xs px-3.5 py-2.5 min-h-[42px] rounded-2xl glass-subcard hover:bg-white/85 text-[#141316] transition-colors cursor-pointer"
                      >
                        {q}
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-4 pb-safe border-t border-black/10 bg-white/55 backdrop-blur-lg"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about tax slabs, 44ADA, 115BAA, or Form 16..."
                  className="flex-1 min-h-[44px] rounded-full glass-subcard px-4 py-2.5 text-sm text-[#141316] placeholder:text-[#7A726D] focus:outline-none focus:ring-2 focus:ring-[#141316]/25 focus:bg-white/90"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.92 }}
                  disabled={isLoading || !input.trim()}
                  aria-label="Send message"
                  className="h-11 w-11 rounded-full glass-pill-active text-white hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              </div>
              <p className="mt-2 text-[11px] text-[#6B645F]">
                Advisory guidance only. Arithmetic is computed deterministically by the tax engine.
              </p>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
