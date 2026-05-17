#!/usr/bin/env node
import "dotenv/config";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { Command } from "commander";
import { runCampaign } from "../src/index";
import { buildCsv, parseProspectsCsv, parseProspectsJson } from "../src/utils";
import type { ProgressStep } from "../src/index";
import type { ProspectInput } from "../src/types";

const program = new Command();

program
  .name("campaign")
  .description(
    "Drop your URL and a CSV of prospects. Get a research brief + 2 personalized cold\n" +
      "emails for each. BYOL — bring your own list.\n" +
      "By BuzzLead — https://buzzlead.io"
  )
  .version("0.1.0")
  .requiredOption("-m, --my-site <url>", "Your own company URL (sender context)")
  .requiredOption(
    "-i, --input <path>",
    "Path to prospect CSV or JSON. CSV columns: first_name, last_name, email, job_title, company, website_url, linkedin_url"
  )
  .option("-o, --out <path>", "Output CSV path", (v) => v, "./campaign.csv")
  .option("--silent", "Suppress progress output")
  .option("--json", "Print full result as JSON to stdout instead of writing CSV")
  .parse();

const opts = program.opts() as {
  mySite: string;
  input: string;
  out: string;
  silent?: boolean;
  json?: boolean;
};

function checkEnv(): string[] {
  const missing: string[] = [];
  if (!process.env.ANTHROPIC_API_KEY) missing.push("ANTHROPIC_API_KEY");
  return missing;
}

const COLOR = {
  dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
  orange: (s: string) => `\x1b[38;5;208m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  red: (s: string) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
};

function log(...args: unknown[]) {
  if (!opts.silent) console.error(...args);
}

function printHeader() {
  log("");
  log(COLOR.bold("Campaign Builder") + COLOR.dim(" · BuzzLead"));
  log(COLOR.dim("─".repeat(48)));
}

function loadProspects(): ProspectInput[] {
  if (!existsSync(opts.input)) {
    throw new Error(`Input file not found: ${opts.input}`);
  }
  const text = readFileSync(opts.input, "utf-8");
  const isJson = opts.input.toLowerCase().endsWith(".json") || text.trim().startsWith("[");
  return isJson ? parseProspectsJson(text) : parseProspectsCsv(text);
}

function onProgress(step: ProgressStep) {
  if (opts.silent) return;
  const t = new Date().toISOString().slice(11, 19);
  switch (step.kind) {
    case "my-site":
      if (step.status === "start") log(COLOR.dim(t), "  Reading your site…");
      else if (step.data)
        log(
          COLOR.green("  ✓"),
          "Identified",
          COLOR.bold(step.data.name),
          COLOR.dim(`(${(step.data.valueProposition ?? "").slice(0, 60)}…)`)
        );
      break;
    case "prospect": {
      const n = `[${step.index + 1}/${step.total}]`;
      const p = step.prospect;
      if (step.status === "start") {
        log(COLOR.dim(t), COLOR.dim(n), `  Processing ${COLOR.bold(`${p.firstName} ${p.lastName}`)} @ ${p.company}…`);
      } else if (step.status === "done") {
        log(
          COLOR.green("  ✓"),
          COLOR.dim(n),
          `${p.firstName} ${p.lastName}`,
          COLOR.dim(`· ${p.jobTitle} @ ${p.company}`)
        );
      } else if (step.status === "skipped") {
        log(
          COLOR.yellow("  ⊘"),
          COLOR.dim(n),
          `Skipped ${p.firstName} ${p.lastName} @ ${p.company}`,
          COLOR.dim(`(${step.result?.skipReason ?? "unknown"})`)
        );
      }
      break;
    }
  }
}

async function main() {
  const missing = checkEnv();
  if (missing.length) {
    console.error(COLOR.red("Missing required env vars:"), missing.join(", "));
    console.error(COLOR.dim("Copy .env.example to .env and fill in your keys."));
    process.exit(1);
  }

  let prospects: ProspectInput[];
  try {
    prospects = loadProspects();
  } catch (e) {
    console.error(COLOR.red("Failed to load prospect list:"), e instanceof Error ? e.message : String(e));
    process.exit(1);
  }

  printHeader();
  log(COLOR.dim("  My site:    "), opts.mySite);
  log(COLOR.dim("  Input:      "), opts.input, COLOR.dim(`(${prospects.length} prospects)`));
  log(
    COLOR.dim("  Heads-up:   "),
    COLOR.dim(`~${prospects.length * 20 + 15}s, ~$${(prospects.length * 0.04 + 0.02).toFixed(2)} in API costs`)
  );
  log("");

  const started = Date.now();

  try {
    const result = await runCampaign({
      mySiteUrl: opts.mySite,
      prospects,
      onProgress,
    });

    const elapsed = ((Date.now() - started) / 1000).toFixed(1);
    const matched = result.results.filter((r) => !r.skipped).length;
    const skipped = result.results.length - matched;

    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    const csv = buildCsv(result.results);
    if (existsSync(opts.out)) log(COLOR.dim("  (overwriting existing file)"));
    writeFileSync(opts.out, csv, "utf-8");
    log("");
    log(
      COLOR.green("Done in"),
      COLOR.bold(`${elapsed}s`),
      COLOR.dim("·"),
      `${matched} written, ${skipped} skipped`,
      COLOR.dim("·"),
      "→",
      COLOR.bold(opts.out)
    );
    log("");
    log(COLOR.dim("Want this run continuously? →"), COLOR.orange("https://buzzlead.io"));
    log("");
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("");
    console.error(COLOR.red("✗ Failed:"), msg);
    process.exit(1);
  }
}

void main();
