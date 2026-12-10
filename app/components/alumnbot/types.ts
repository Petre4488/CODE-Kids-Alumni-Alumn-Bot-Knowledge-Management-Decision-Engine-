// Tipurile chat-ului Alumn-Bot: mesaje, sesiuni salvate, sesiuni de decizie, template-uri de prompt.

import type { AiActionPlan, AiDocExport, AiMailProposal, AiMeetingProposal } from '../../lib/ai-types';
import type { ResearchCache, SourceDoc, UsedNote, WebSource } from '../../lib/decision-types';
import type { ThinkingMode } from '../../lib/model-router';

export interface TokenUsage {
  embeddingTokens: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface ModelInfo {
  mode: ThinkingMode;
  deployment: string;
  escalatedReason: string | null;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  noteProposal?: string | null;
  actionPlan?: AiActionPlan | null;
  docExport?: AiDocExport | null;
  planApproved?: boolean;
  planResultText?: string;
  meetingProposal?: AiMeetingProposal | null;
  mailProposal?: AiMailProposal | null;
  meetingResult?: { webLink?: string; joinUrl?: string; sent: AiMeetingProposal };
  questionAsked?: string;
  usedWeb?: boolean;
  sources?: SourceDoc[];
  notesUsed?: UsedNote[];
  webSources?: WebSource[];
  modelInfo?: ModelInfo;
  usage?: TokenUsage;
}

export interface DecisionStepRecord {
  id: string;
  step: number;
  aiOutput: string;
  finalSummary?: string | null;
  userFeedback?: string;
  usage: TokenUsage;
}

export interface DecisionSession {
  topic: string;
  maxIterations: number;
  webSearch: boolean;
  researchCache: ResearchCache | null;
  needsWebPermission?: boolean;
  permissionMessage?: string;
  steps: DecisionStepRecord[];
}

export interface SavedSessionItem {
  id: string;
  title: string;
  department: string | null;
  session_type: 'chat' | 'decision';
  total_tokens: number;
  total_cost_usd: number;
  updated_at: string;
}

export interface PromptTemplate {
  id: string;
  label: string;
  category: string;
  body: string;
  suggestedMode?: ThinkingMode;
}
