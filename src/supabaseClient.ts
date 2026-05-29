import { createClient } from "@supabase/supabase-js";
import { SavedRule, TrafficReport } from "./types";

const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL;
const supabaseAnonKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY;

// Check if keys are present and valid
export const isSupabaseConfigured = !!(
  supabaseUrl &&
  supabaseAnonKey &&
  typeof supabaseUrl === "string" &&
  (supabaseUrl.startsWith("http://") || supabaseUrl.startsWith("https://")) &&
  supabaseUrl !== "undefined" &&
  supabaseAnonKey !== "undefined"
);


// In-memory or localStorage cache for local-first testing
const LOCAL_STORAGE_SAVED_RULES_KEY = "drivelegal_saved_rules";
const LOCAL_STORAGE_TRAFFIC_REPORTS_KEY = "drivelegal_traffic_reports";

// Base rules setup for mock if empty
const defaultReports: TrafficReport[] = [
  {
    id: "rep-1",
    lat: 13.0827, // Chennai Central area
    lng: 80.2707,
    roadName: "Poonamallee High Road",
    reportType: "police",
    severity: "medium",
    comment: "Helmet checking active near railway station",
    reportedAt: new Date().toISOString(),
    votes: 4
  },
  {
    id: "rep-2",
    lat: 12.9716, // Bangalore
    lng: 77.5946,
    roadName: "Kasturba Road",
    reportType: "no_parking",
    severity: "high",
    comment: "Towing vehicle active, do not park here",
    reportedAt: new Date().toISOString(),
    votes: 11
  },
  {
    id: "rep-3",
    lat: 19.0760, // Mumbai
    lng: 72.8777,
    roadName: "Sion Bandra Link Rd",
    reportType: "jam",
    severity: "high",
    comment: "Water logging and double parking causing heavy backlog",
    reportedAt: new Date().toISOString(),
    votes: 8
  }
];

// Initialize localStorage with some dummy data for excellent demo experience in India
if (!localStorage.getItem(LOCAL_STORAGE_TRAFFIC_REPORTS_KEY)) {
  localStorage.setItem(LOCAL_STORAGE_TRAFFIC_REPORTS_KEY, JSON.stringify(defaultReports));
}

// Actual Supabase Client instance (will be mock if no keys can be read client-side)
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * database controller abstraction that executes remotely if Supabase is linked,
 * or drops back to secure client storage instantly.
 */
export const db = {
  // --- SAVED RULES BOOKMARKS ---
  async getSavedRules(): Promise<SavedRule[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("saved_rules")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && data) return data as SavedRule[];
    }
    const local = localStorage.getItem(LOCAL_STORAGE_SAVED_RULES_KEY);
    return local ? JSON.parse(local) : [];
  },

  async saveRule(rule: Omit<SavedRule, "id" | "createdAt">): Promise<SavedRule> {
    const newRule: SavedRule = {
      ...rule,
      id: "rule-" + Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("saved_rules")
        .insert([{
          lat: rule.lat,
          lng: rule.lng,
          title: rule.title,
          category: rule.category,
          description: rule.description
        }])
        .select()
        .single();
      if (!error && data) return data as SavedRule;
    }

    const current = await this.getSavedRules();
    const updated = [newRule, ...current];
    localStorage.setItem(LOCAL_STORAGE_SAVED_RULES_KEY, JSON.stringify(updated));
    return newRule;
  },

  async deleteRule(id: string): Promise<boolean> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from("saved_rules")
        .delete()
        .eq("id", id);
      if (!error) return true;
    }
    const current = await this.getSavedRules();
    const updated = current.filter((r) => r.id !== id);
    localStorage.setItem(LOCAL_STORAGE_SAVED_RULES_KEY, JSON.stringify(updated));
    return true;
  },

  // --- TRAFFIC INCIDENTS & POLICE CHECK REPORTS ---
  async getTrafficReports(): Promise<TrafficReport[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("traffic_reports")
        .select("*")
        .order("reported_at", { ascending: false });
      if (!error && data) return data as TrafficReport[];
    }
    const local = localStorage.getItem(LOCAL_STORAGE_TRAFFIC_REPORTS_KEY);
    return local ? JSON.parse(local) : [];
  },

  async addTrafficReport(report: Omit<TrafficReport, "id" | "reportedAt" | "votes">): Promise<TrafficReport> {
    const newReport: TrafficReport = {
      ...report,
      id: "report-" + Math.random().toString(36).substring(2, 9),
      reportedAt: new Date().toISOString(),
      votes: 1
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("traffic_reports")
        .insert([{
          lat: report.lat,
          lng: report.lng,
          road_name: report.roadName,
          report_type: report.reportType,
          severity: report.severity,
          comment: report.comment,
          votes: 1
        }])
        .select()
        .single();
      if (!error && data) return data as TrafficReport;
    }

    const current = await this.getTrafficReports();
    const updated = [newReport, ...current];
    localStorage.setItem(LOCAL_STORAGE_TRAFFIC_REPORTS_KEY, JSON.stringify(updated));
    return newReport;
  },

  async upvoteReport(id: string): Promise<boolean> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc("increment_votes", { report_id: id });
      if (!error) return true;
    }
    const current = await this.getTrafficReports();
    const updated = current.map((r) => {
      if (r.id === id) {
        return { ...r, votes: r.votes + 1 };
      }
      return r;
    });
    localStorage.setItem(LOCAL_STORAGE_TRAFFIC_REPORTS_KEY, JSON.stringify(updated));
    return true;
  }
};
