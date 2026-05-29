export type TransportMode = "car" | "bike" | "auto" | "truck";

export interface Coordinates {
  lat: number;
  lng: number;
  isLive: boolean;
  accuracy?: number;
}

export interface ActiveAlert {
  id: string;
  category: "parking" | "horn" | "speed" | "helmet" | "seatbelt" | "oneway" | "zone";
  title: string;
  message: string;
  severity: "info" | "warning" | "danger";
  badge: string;
  voiceText: string;
  triggeredAt: number;
}

export interface MapElement {
  id: string;
  type: string; // e.g. "school", "hospital", "police", "bus_stop", "one_way", "junction", "primary_highway"
  name: string;
  distance: number;
  lat: number;
  lng: number;
  details?: string;
}

export interface RuleMatchConfig {
  key: string;
  title: string;
  description: string;
  mvaSection?: string;
  fineAmount?: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  timestamp: string;
  engine?: string;
}

export interface LegalHelpPlace {
  id: string;
  name: string;
  type: "police" | "rto" | "parking";
  distance: number;
  lat: number;
  lng: number;
  phone?: string;
}

export interface DemoCity {
  name: string;
  lat: number;
  lng: number;
  description: string;
  features: string[];
}

export interface SavedRule {
  id: string;
  lat: number;
  lng: number;
  title: string;
  category: "parking" | "horn" | "speed" | "school" | "hospital" | "other";
  description: string;
  createdAt: string;
}

export interface TrafficReport {
  id: string;
  lat: number;
  lng: number;
  roadName: string;
  reportType: "police" | "no_parking" | "jam" | "hump" | "accident" | "other";
  severity: "low" | "medium" | "high";
  comment: string;
  reportedAt: string;
  votes: number;
}

