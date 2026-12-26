// Shared OpenCRE lexical ranker for the browser, Node CI, and the CLI.
// One engine: do not add a Python scorer.

export const LEXICAL_CONFIG = {
  name: "bm25",
  version: "1.0.0",
  tokenizer: "[a-z0-9][a-z0-9-]*",
  stopword_list_version: "1",
  k1: 1.5,
  b: 0.75,
  min_token_length: 2,
  score_decimals: 6,
  mode_a_fields: ["cre_id", "title", "scope"],
  mode_a_note: "Mode A ranks published CRE identifier, official name, and hierarchy path until enrichment has reviewed_on. E03 (enriched records) is a labeled benchmark, not a silent Mode A change."
};

export const STOPWORDS_V1 = new Set(
  "a an and are as at be by for from has in is it its of on or that the to with who whose how what which".split(" ")
);

const TOKEN_RE = /[a-z0-9][a-z0-9-]*/g;

export function tokenize(text) {
  const raw = String(text || "").toLowerCase().match(TOKEN_RE) || [];
  return raw.filter((token) => token.length >= LEXICAL_CONFIG.min_token_length && !STOPWORDS_V1.has(token));
}

export function documentText(record) {
  return [record.cre_id, record.title, record.scope].filter(Boolean).join(" ");
}

function roundScore(score) {
  const factor = 10 ** LEXICAL_CONFIG.score_decimals;
  return Math.round(score * factor) / factor;
}

export function buildIndex(records) {
  const docs = records.map((record) => {
    const tokens = tokenize(documentText(record));
    return {
      cre_id: record.cre_id,
      title: record.title,
      scope: record.scope,
      tokens,
      len: tokens.length
    };
  });
  const df = Object.create(null);
  let total = 0;
  docs.forEach((doc) => {
    total += doc.len;
    const seen = new Set(doc.tokens);
    seen.forEach((token) => {
      df[token] = (df[token] || 0) + 1;
    });
  });
  return {
    docs,
    df,
    n: docs.length,
    avgdl: total / (docs.length || 1),
    config: LEXICAL_CONFIG
  };
}

function idf(token, index) {
  const n = index.n;
  const df = index.df[token] || 0;
  return Math.log(1 + (n - df + 0.5) / (df + 0.5));
}

export function rank(query, index, limit) {
  const cap = Math.max(1, limit || 15);
  const qTokens = tokenize(query);
  const k1 = LEXICAL_CONFIG.k1;
  const b = LEXICAL_CONFIG.b;
  const scored = index.docs.map((doc) => {
    const tf = Object.create(null);
    doc.tokens.forEach((token) => {
      tf[token] = (tf[token] || 0) + 1;
    });
    let score = 0;
    qTokens.forEach((token) => {
      const f = tf[token] || 0;
      const denom = f + k1 * (1 - b + b * doc.len / index.avgdl);
      score += idf(token, index) * (f * (k1 + 1)) / (denom || 1);
    });
    return {
      cre_id: doc.cre_id,
      title: doc.title,
      scope: doc.scope,
      score: roundScore(score)
    };
  }).filter((row) => row.score > 0);
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.cre_id < b.cre_id) return -1;
    if (a.cre_id > b.cre_id) return 1;
    return 0;
  });
  return scored.slice(0, cap);
}

export function rankWithOverflow(query, index, shownLimit) {
  const shown = Math.max(10, Math.min(20, shownLimit || 15));
  const ranked = rank(query, index, shown + 1);
  const included = ranked.slice(0, shown);
  const next = ranked[shown] || null;
  return { included, next, ranked };
}

function parseArgs(argv) {
  const out = { query: "", catalog: "", limit: 15 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--query") out.query = argv[++i] || "";
    else if (arg === "--catalog") out.catalog = argv[++i] || "";
    else if (arg === "--limit") out.limit = Number(argv[++i] || 15);
  }
  return out;
}

async function runCli(argv) {
  const fs = await import("node:fs");
  const args = parseArgs(argv);
  if (!args.query || !args.catalog) {
    process.stderr.write("Usage: node shared/opencre-lexical.mjs --query TEXT --catalog export/opencre-compact.json [--limit 15]\n");
    process.exitCode = 1;
    return;
  }
  const catalog = JSON.parse(fs.readFileSync(args.catalog, "utf8"));
  const index = buildIndex(catalog.records);
  const rows = rank(args.query, index, args.limit);
  process.stdout.write(JSON.stringify({ config: LEXICAL_CONFIG, query: args.query, results: rows }, null, 2) + "\n");
}

const isNode = typeof process !== "undefined" && process.versions && process.versions.node;
if (isNode && process.argv[1]) {
  import("node:url").then(({ pathToFileURL }) => {
    if (import.meta.url === pathToFileURL(process.argv[1]).href) {
      return runCli(process.argv.slice(2));
    }
    return undefined;
  });
}
