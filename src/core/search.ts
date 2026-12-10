/**
 * Поиск внутри приложения.
 * Поисковики (DuckDuckGo, Brave, Mojeek, Startpage) запрещают встраивание
 * в iframe через CSP frame-ancestors, поэтому их страницы не грузятся.
 * Решение: запрашиваем результаты у API с CORS и рисуем сами.
 */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: "duckduckgo" | "wikipedia" | "direct";
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  directUrl: string | null;
  abstract?: string;
}

/** DDG Instant Answer API — CORS разрешён, отдаёт abstract + related topics. */
async function ddg(q: string): Promise<{ results: SearchResult[]; abstract?: string; direct?: string }> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;
    const r = await fetch(url);
    if (!r.ok) return { results: [] };
    const j = await r.json();
    const out: SearchResult[] = [];

    if (j.AbstractURL && j.AbstractText) {
      out.push({
        title: j.AbstractText.split(".")[0].slice(0, 80) || j.AbstractURL,
        url: j.AbstractURL,
        snippet: j.AbstractText,
        source: "duckduckgo"
      });
    }
    const addTopics = (topics: any[], depth = 0) => {
      for (const t of topics ?? []) {
        if (t.Topics) addTopics(t.Topics, depth + 1);
        else if (t.FirstURL && t.Text) {
          out.push({
            title: t.Text.split(" - ")[0].slice(0, 80),
            url: t.FirstURL,
            snippet: t.Text,
            source: "duckduckgo"
          });
        }
        if (out.length >= 8) break;
      }
    };
    addTopics(j.RelatedTopics);
    return { results: out, abstract: j.AbstractText || undefined, direct: j.AbstractURL || undefined };
  } catch {
    return { results: [] };
  }
}

/** Wikipedia OpenSearch — CORS разрешён (origin=*). */
async function wikipedia(q: string): Promise<SearchResult[]> {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=5&format=json&origin=*`;
    const r = await fetch(url);
    if (!r.ok) return [];
    const [_, titles, descriptions, urls] = await r.json();
    return (titles as string[]).map((t, i) => ({
      title: t,
      url: urls[i],
      snippet: (descriptions[i] as string) || `Статья в Википедии: ${t}`,
      source: "wikipedia" as const
    }));
  } catch {
    return [];
  }
}

/** Объединённый поиск: DDG + Wikipedia, без дублей по URL. */
export async function search(q: string): Promise<SearchResponse> {
  const query = q.trim();
  if (!query) return { query, results: [], directUrl: null };

  // если это похоже на URL — просто открываем
  if (/^[a-z]+:\/\//i.test(query) || (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(query) && !query.includes(" "))) {
    const direct = query.includes("://") ? query : `https://${query}`;
    return { query, results: [], directUrl: direct };
  }

  const [d, w] = await Promise.all([ddg(query), wikipedia(query)]);

  const seen = new Set<string>();
  const results: SearchResult[] = [];
  for (const r of [...d.results, ...w]) {
    const key = r.url.replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(r);
    if (results.length >= 10) break;
  }

  return {
    query,
    results,
    directUrl: d.direct ?? null,
    abstract: d.abstract
  };
}

/** URL страницы поиска для «открыть во внешнем браузере». */
export function externalSearchUrl(q: string, engineUrl: string): string {
  return engineUrl.replace("%s", encodeURIComponent(q));
}
