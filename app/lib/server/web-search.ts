// Zonă: server-only — căutarea web (Tavily). Se apelează doar când utilizatorul a activat-o.

export interface WebResult {
  title: string;
  url: string;
  content: string;
}

export async function searchWeb(
  query: string,
  options: {
    searchDepth: 'basic' | 'advanced';
    maxResults: number;
    missingKeyMessage: string;
  }
): Promise<WebResult[]> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    throw new Error(options.missingKeyMessage);
  }

  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: options.searchDepth,
      max_results: options.maxResults,
    }),
  });

  if (!res.ok) {
    throw new Error(`Eroare la căutarea web (${res.status}).`);
  }

  const data = await res.json();
  return (data.results || []).map((r: { title: string; url: string; content: string }) => ({
    title: r.title,
    url: r.url,
    content: r.content,
  }));
}
