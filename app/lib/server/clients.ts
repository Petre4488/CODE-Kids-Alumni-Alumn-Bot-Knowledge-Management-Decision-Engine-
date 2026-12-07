// Zonă: server-only — clienții Supabase și Azure OpenAI, creați la cerere (nu la import).

import { createClient } from '@supabase/supabase-js';
import { AzureOpenAI } from 'openai';

export const AZURE_API_VERSION = '2025-04-01-preview';

export function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );
}

export function getAzureClient() {
  return new AzureOpenAI({
    endpoint: process.env.AZURE_OPENAI_ENDPOINT!,
    apiKey: process.env.AZURE_OPENAI_API_KEY!,
    apiVersion: AZURE_API_VERSION,
  });
}
