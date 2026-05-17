export interface CompanyProfile {
  name: string;
  description: string;
  valueProposition: string;
  targetICP: string;
  caseStudies: string[];
  services: string[];
}

/** Input: a prospect the user already has (BYOL — bring your own list). */
export interface ProspectInput {
  firstName: string;
  lastName: string;
  email?: string;
  jobTitle: string;
  company: string;
  websiteUrl: string;
  linkedinUrl?: string;
}

export interface ProspectResearch {
  companyName: string;
  whatTheyDo: string;
  targetCustomer: string;
  currentGrowthSignal: string | null;
  mainChallenge: string;
  bestAngle: string;
}

export interface ProspectResult {
  prospect: ProspectInput;
  research: ProspectResearch | null;
  email1: string;
  email2: string;
  skipped?: boolean;
  skipReason?: string;
}

export interface CampaignResult {
  companyProfile: CompanyProfile;
  results: ProspectResult[];
}
