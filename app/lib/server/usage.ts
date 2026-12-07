// Zonă: server-only — costul apelurilor AI și jurnalul din `chat_logs` (FinOps).

import { getSupabase } from './clients';

const EMBEDDING_RATE_PER_MILLION = 0.02;

export function estimateCostUsd({
  embeddingTokens,
  promptTokens = 0,
  completionTokens = 0,
  inputRatePerMillion = 0,
  outputRatePerMillion = 0,
}: {
  embeddingTokens: number;
  promptTokens?: number;
  completionTokens?: number;
  inputRatePerMillion?: number;
  outputRatePerMillion?: number;
}): number {
  return (
    (embeddingTokens / 1_000_000) * EMBEDDING_RATE_PER_MILLION +
    (promptTokens / 1_000_000) * inputRatePerMillion +
    (completionTokens / 1_000_000) * outputRatePerMillion
  );
}

export async function logChatUsage(entry: {
  question: string;
  used_web: boolean;
  embedding_tokens: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens: number;
  estimated_cost_usd: number;
}) {
  await getSupabase().from('chat_logs').insert(entry);
}

export async function getAllTimeUsage() {
  const supabase = getSupabase();
  const { data } = await supabase
    .from('chat_logs')
    .select('total_tokens, estimated_cost_usd');

  if (!data) return { totalTokens: 0, totalCostUsd: 0, totalPrompts: 0 };

  return data.reduce(
    (acc, row) => ({
      totalTokens: acc.totalTokens + (row.total_tokens || 0),
      totalCostUsd: acc.totalCostUsd + Number(row.estimated_cost_usd || 0),
      totalPrompts: acc.totalPrompts + 1,
    }),
    { totalTokens: 0, totalCostUsd: 0, totalPrompts: 0 }
  );
}
