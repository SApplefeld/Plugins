// token-prices.js: the vendor price table the kit prices tokens by, and the one
// copy of it in the repository. `memq plan-cost` and `memq plan-costs` read it
// from the installed plugin, and test-personas/reading-prices.mjs imports it
// and hands the same names to the journal reading scripts and their suites. It
// runs nothing on load.

// The vendor's published prices, USD per million tokens, and where and when
// they were read. A row matches the model id equal to its `model`, or its
// `model` followed by a hyphen and an eight-digit date, so
// claude-haiku-4-5-20251001 takes its family's row and claude-fable-5-10
// takes none rather than Fable 5.1's. A turn whose model matches no row is
// unpriced, never priced at another row's rate. The vendor prices Haiku 5.5
// in two tiers split at a 100,000-token prompt, and its row holds the upper
// tier, because a meter line sums a turn's model calls and cannot tell a
// call's prompt size.
const PRICES_PAGE = "https://platform.claude.com/docs/en/about-claude/pricing";
const PRICES_READ = "2026-12-21";
const PRICE_MAX_AGE_DAYS = 30;
const PRICES = [
  { model: "claude-opus-5-6", input: 4, output: 20, cacheWrite: 8, cacheRead: 0.2 },
  { model: "claude-opus-5-5", input: 4, output: 20, cacheWrite: 8, cacheRead: 0.2 },
  { model: "claude-fable-5-1", input: 10, output: 50, cacheWrite: 20, cacheRead: 0.25 },
  { model: "claude-fable-5-2", input: 8, output: 40, cacheWrite: 16, cacheRead: 0.2 },
  { model: "claude-sonnet-5-6", input: 2, output: 10, cacheWrite: 4, cacheRead: 0.1 },
  { model: "claude-sonnet-5-5", input: 2, output: 10, cacheWrite: 4, cacheRead: 0.1 },
  { model: "claude-haiku-4-5", input: 1, output: 5, cacheWrite: 2, cacheRead: 0.1 },
  { model: "claude-haiku-5-5", input: 0.5, output: 2.5, cacheWrite: 1, cacheRead: 0.05 },
];

function priceOf(model) {
  if (typeof model !== "string") return null;
  return PRICES.find((p) => model === p.model
    || (model.startsWith(p.model) && /^-[0-9]{8}$/.test(model.slice(p.model.length)))) ?? null;
}

module.exports = { PRICES_PAGE, PRICES_READ, PRICE_MAX_AGE_DAYS, PRICES, priceOf };
