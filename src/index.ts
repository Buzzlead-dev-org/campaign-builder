// @buzzlead/campaign-builder — public API
// BYOL pipeline: drop your URL + a list of prospects, get a research brief
// and 2 personalized cold emails per prospect.

export type {
  CompanyProfile,
  ProspectInput,
  ProspectResearch,
  ProspectResult,
  CampaignResult,
} from "./types";

export { scrapeWebsite } from "./scrape";
export {
  consolidateCompanyProfile,
  consolidateProspectProfile,
  generateEmail1,
  generateEmail2,
} from "./anthropic";

import { scrapeWebsite } from "./scrape";
import {
  consolidateCompanyProfile,
  consolidateProspectProfile,
  generateEmail1,
  generateEmail2,
} from "./anthropic";
import type {
  CompanyProfile,
  ProspectInput,
  ProspectResult,
  CampaignResult,
} from "./types";

export interface RunOptions {
  /** Your own company's URL (sender context for email generation). */
  mySiteUrl: string;
  /** The list of prospects to generate emails for. */
  prospects: ProspectInput[];
  /** Optional progress callback. */
  onProgress?: (step: ProgressStep) => void;
}

export type ProgressStep =
  | { kind: "my-site"; status: "start" | "done"; data?: CompanyProfile }
  | {
      kind: "prospect";
      index: number;
      total: number;
      prospect: ProspectInput;
      status: "start" | "done" | "skipped";
      result?: ProspectResult;
    };

export async function runCampaign(opts: RunOptions): Promise<CampaignResult> {
  const { mySiteUrl, prospects, onProgress } = opts;
  const tick = (s: ProgressStep) => onProgress?.(s);

  // Step 1: Build sender company profile from user's own site
  tick({ kind: "my-site", status: "start" });
  const mySiteMarkdown = await scrapeWebsite(mySiteUrl);
  const companyProfile = await consolidateCompanyProfile(mySiteMarkdown);
  tick({ kind: "my-site", status: "done", data: companyProfile });

  // Step 2: For each prospect, scrape + research + email1 + email2
  const results: ProspectResult[] = [];
  for (let i = 0; i < prospects.length; i++) {
    const p = prospects[i];
    tick({
      kind: "prospect",
      index: i,
      total: prospects.length,
      prospect: p,
      status: "start",
    });

    try {
      const markdown = await scrapeWebsite(p.websiteUrl);
      const research = await consolidateProspectProfile(markdown);
      const email1 = await generateEmail1(
        companyProfile,
        research,
        p.firstName,
        p.jobTitle,
        p.company
      );
      const email2 = await generateEmail2(
        companyProfile,
        research,
        p.firstName,
        p.jobTitle,
        p.company,
        email1
      );

      const r: ProspectResult = {
        prospect: p,
        research,
        email1,
        email2,
      };
      results.push(r);
      tick({
        kind: "prospect",
        index: i,
        total: prospects.length,
        prospect: p,
        status: "done",
        result: r,
      });
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      const r: ProspectResult = {
        prospect: p,
        research: null,
        email1: "",
        email2: "",
        skipped: true,
        skipReason: reason,
      };
      results.push(r);
      tick({
        kind: "prospect",
        index: i,
        total: prospects.length,
        prospect: p,
        status: "skipped",
        result: r,
      });
    }
  }

  return { companyProfile, results };
}
