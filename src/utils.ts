import type { ProspectInput, ProspectResult } from "./types";

function q(v: string | null | undefined): string {
  const s = (v ?? "").toString();
  return `"${s.replace(/"/g, '""').replace(/\r?\n/g, "\\n")}"`;
}

export function buildCsv(results: ProspectResult[]): string {
  const headers = [
    "first_name",
    "last_name",
    "email",
    "job_title",
    "company",
    "website_url",
    "linkedin_url",
    "research_summary",
    "email_1",
    "email_2",
    "skipped",
    "skip_reason",
  ];
  const lines = [headers.map(q).join(",")];
  for (const r of results) {
    const research = r.research
      ? `${r.research.companyName}: ${r.research.whatTheyDo} | Signal: ${r.research.currentGrowthSignal ?? "n/a"} | Challenge: ${r.research.mainChallenge} | Angle: ${r.research.bestAngle}`
      : "";
    lines.push(
      [
        r.prospect.firstName,
        r.prospect.lastName,
        r.prospect.email,
        r.prospect.jobTitle,
        r.prospect.company,
        r.prospect.websiteUrl,
        r.prospect.linkedinUrl,
        research,
        r.email1,
        r.email2,
        r.skipped ? "yes" : "",
        r.skipReason ?? "",
      ]
        .map(q)
        .join(",")
    );
  }
  return lines.join("\n");
}

// ── CSV input parser ────────────────────────────────────────────────────────

/** Parse a small CSV (no embedded newlines in quotes assumed). */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        result.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
  }
  result.push(cur);
  return result.map((v) => v.trim());
}

const HEADER_ALIASES: Record<string, keyof ProspectInput> = {
  // canonical
  firstname: "firstName",
  first_name: "firstName",
  "first name": "firstName",
  lastname: "lastName",
  last_name: "lastName",
  "last name": "lastName",
  email: "email",
  "email address": "email",
  jobtitle: "jobTitle",
  job_title: "jobTitle",
  "job title": "jobTitle",
  title: "jobTitle",
  role: "jobTitle",
  company: "company",
  "company name": "company",
  organization: "company",
  websiteurl: "websiteUrl",
  website_url: "websiteUrl",
  "website url": "websiteUrl",
  website: "websiteUrl",
  url: "websiteUrl",
  domain: "websiteUrl",
  linkedinurl: "linkedinUrl",
  linkedin_url: "linkedinUrl",
  "linkedin url": "linkedinUrl",
  linkedin: "linkedinUrl",
};

function normalizeHeader(h: string): keyof ProspectInput | null {
  const k = h.toLowerCase().replace(/^"|"$/g, "").trim();
  return HEADER_ALIASES[k] ?? null;
}

export function parseProspectsCsv(text: string): ProspectInput[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error("CSV needs at least a header row and one data row");
  }

  const rawHeaders = parseCsvLine(lines[0]);
  const headers = rawHeaders.map(normalizeHeader);

  const required: (keyof ProspectInput)[] = ["firstName", "company", "jobTitle", "websiteUrl"];
  const missing = required.filter((r) => !headers.includes(r));
  if (missing.length) {
    throw new Error(
      `CSV missing required columns: ${missing.join(", ")}. Expected at minimum: first_name, company, job_title, website_url.`
    );
  }

  const prospects: ProspectInput[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const p: Partial<ProspectInput> = {};
    headers.forEach((h, j) => {
      if (!h) return;
      const v = cells[j] ?? "";
      (p as Record<string, string>)[h] = v;
    });
    // Defaults
    if (!p.firstName) continue;
    if (!p.company) continue;
    if (!p.jobTitle) continue;
    if (!p.websiteUrl) continue;
    prospects.push({
      firstName: p.firstName,
      lastName: p.lastName ?? "",
      email: p.email,
      jobTitle: p.jobTitle,
      company: p.company,
      websiteUrl: p.websiteUrl,
      linkedinUrl: p.linkedinUrl,
    });
  }

  if (prospects.length === 0) {
    throw new Error("No valid rows found in CSV (each row needs firstName, jobTitle, company, websiteUrl).");
  }
  return prospects;
}

export function parseProspectsJson(text: string): ProspectInput[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Could not parse JSON input");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("JSON input must be an array of prospects");
  }
  return parsed.map((row, i) => {
    if (!row || typeof row !== "object") {
      throw new Error(`Row ${i} is not an object`);
    }
    const r = row as Record<string, unknown>;
    const get = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
    const firstName = get("firstName") || get("first_name");
    const lastName = get("lastName") || get("last_name");
    const jobTitle = get("jobTitle") || get("job_title") || get("title");
    const company = get("company");
    const websiteUrl = get("websiteUrl") || get("website_url") || get("website") || get("url");
    if (!firstName || !jobTitle || !company || !websiteUrl) {
      throw new Error(`Row ${i} missing one of: firstName, jobTitle, company, websiteUrl`);
    }
    return {
      firstName,
      lastName,
      email: get("email") || undefined,
      jobTitle,
      company,
      websiteUrl,
      linkedinUrl: get("linkedinUrl") || get("linkedin_url") || undefined,
    };
  });
}
