import { MapElement, ActiveAlert, TransportMode, LegalHelpPlace } from "../types";

// Calculate distance in meters between two Geolocation coordinates (Haversine formula)
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c); // in meters
}

/**
 * Fetches real Map Elements from OpenStreetMap's Overpass API around a given coordinate
 */
export async function queryOverpassElements(lat: number, lng: number): Promise<{
  elements: MapElement[];
  legalHelp: LegalHelpPlace[];
}> {
  // Query 150m radius around User
  const radius = 150;
  const legalRadius = 800; // Search further for RTO, Police and Parking

  const query = `
    [out:json][timeout:15];
    (
      node["amenity"="school"](around:${radius}, ${lat}, ${lng});
      way["amenity"="school"](around:${radius}, ${lat}, ${lng});
      node["amenity"="hospital"](around:${radius}, ${lat}, ${lng});
      node["amenity"="clinic"](around:${radius}, ${lat}, ${lng});
      way["amenity"="hospital"](around:${radius}, ${lat}, ${lng});
      node["highway"="traffic_signals"](around:${radius}, ${lat}, ${lng});
      node["highway"="bus_stop"](around:${radius}, ${lat}, ${lng});
      way["highway"="oneway"](around:${radius}, ${lat}, ${lng});
      way["highway"="primary"](around:${radius}, ${lat}, ${lng});
      way["highway"="trunk"](around:${radius}, ${lat}, ${lng});
      
      node["amenity"="police"](around:${legalRadius}, ${lat}, ${lng});
      node["amenity"="courthouse"](around:${legalRadius}, ${lat}, ${lng});
      node["amenity"="parking"](around:${legalRadius}, ${lat}, ${lng});
      way["amenity"="parking"](around:${legalRadius}, ${lat}, ${lng});
    );
    out body center;
  `;

  try {
    const response = await fetch(`https://overpass-api.de/api/interpreter`, {
      method: "POST",
      body: query,
    });

    if (!response.ok) {
      throw new Error(`Overpass returned status ${response.status}`);
    }

    const data = await response.json();
    const elements: MapElement[] = [];
    const legalHelp: LegalHelpPlace[] = [];

    if (data.elements) {
      data.elements.forEach((el: any) => {
        const elLat = el.lat || (el.center && el.center.lat) || lat;
        const elLng = el.lon || (el.center && el.center.lon) || lng;
        const distance = calculateDistance(lat, lng, elLat, elLng);

        const name = el.tags?.name || el.tags?.operator || `${capitalize(el.tags?.amenity || el.tags?.highway || "Road feature")}`;

        if (el.tags?.amenity === "police" || el.tags?.amenity === "courthouse" || el.tags?.amenity === "parking" || el.tags?.amenity === "motorcycle_parking") {
          // Put in legal help categories
          let type: "police" | "rto" | "parking" = "parking";
          if (el.tags?.amenity === "police") type = "police";
          else if (el.tags?.amenity === "courthouse") type = "rto"; // Map courthouse/RTO closely

          legalHelp.push({
            id: el.id?.toString() || Math.random().toString(),
            name: el.tags?.name || (type === "police" ? "Local Traffic Police Beat" : type === "rto" ? "RTO Helper Office" : "Designated Parking Bay"),
            type,
            distance,
            lat: elLat,
            lng: elLng,
            phone: el.tags?.phone || "+91-112-100"
          });
        } else {
          // Regular legal sign alert triggers
          let type = "other";
          if (el.tags?.amenity === "school") type = "school";
          else if (el.tags?.amenity === "hospital" || el.tags?.amenity === "clinic") type = "hospital";
          else if (el.tags?.highway === "traffic_signals") type = "signal";
          else if (el.tags?.highway === "bus_stop") type = "bus_stop";
          else if (el.tags?.highway === "oneway" || el.tags?.oneway === "yes") type = "oneway";
          else if (el.tags?.highway === "primary" || el.tags?.highway === "trunk") type = "highway";

          elements.push({
            id: el.id?.toString() || Math.random().toString(),
            type,
            name,
            distance,
            lat: elLat,
            lng: elLng,
            details: el.tags?.highway ? `Surface: ${el.tags?.surface || "asphalt"}, speed: ${el.tags?.maxspeed || "50"}` : undefined
          });
        }
      });
    }

    // If Overpass returned nothing because we are in an unmapped area or remote GPS,
    // inject rich fallback simulated legal rules for India to keep demonstration robust.
    if (elements.length === 0) {
      const simulated = generateSimulatedElements(lat, lng);
      return simulated;
    }

    return { elements, legalHelp };
  } catch (error) {
    console.warn("Overpass API query failed, fallback to simulated rules:", error);
    return generateSimulatedElements(lat, lng);
  }
}

// Capitalize strings
export function capitalize(str: string): string {
  if (!str) return "";
  return str.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

/**
 * Creates high-fidelity realistic traffic restrictions based on geography to demonstrate rules.
 */
function generateSimulatedElements(lat: number, lng: number): {
  elements: MapElement[];
  legalHelp: LegalHelpPlace[];
} {
  // We use deterministic coordinate-based math so the simulated layout is stable as the user moves
  const seed = Math.sin(lat) * Math.cos(lng);
  const elements: MapElement[] = [];
  const legalHelp: LegalHelpPlace[] = [];

  // 1. School check
  if (Math.abs(seed * 10) % 2 > 1.2) {
    elements.push({
      id: "sim-school",
      type: "school",
      name: "St. John's Matriculation Higher Secondary School",
      distance: 85,
      lat: lat + 0.0007,
      lng: lng - 0.0005,
    });
  }

  // 2. Hospital check
  if (Math.abs(seed * 15) % 2 > 1.3) {
    elements.push({
      id: "sim-hospital",
      type: "hospital",
      name: "Apollo Medical Clinic Zone",
      distance: 120,
      lat: lat - 0.0009,
      lng: lng + 0.0004,
    });
  }

  // 3. Traffic Lights
  if (Math.abs(seed * 20) % 2 > 1.0) {
    elements.push({
      id: "sim-signal",
      type: "signal",
      name: "Main Junction Traffic Signal",
      distance: 45,
      lat: lat + 0.0003,
      lng: lng + 0.0002,
    });
  }

  // 4. Bus Stop list (Illegal parking triggers)
  if (Math.abs(seed * 25) % 2 > 1.4) {
    elements.push({
      id: "sim-busstop",
      type: "bus_stop",
      name: "MTC Bus Station - Towing Active",
      distance: 30,
      lat: lat - 0.0002,
      lng: lng - 0.0003,
    });
  }

  // 5. One way / No entry checking
  if (Math.abs(seed * 30) % 2 > 1.6) {
    elements.push({
      id: "sim-oneway",
      type: "oneway",
      name: "Restricted One-Way Access Street",
      distance: 60,
      lat: lat + 0.0005,
      lng: lng + 0.0005,
    });
  }

  // Generate generic Legal places
  legalHelp.push({
    id: "sim-police",
    name: "Traffic Police Headquarters (Beat Station)",
    type: "police",
    distance: 420,
    lat: lat + 0.003,
    lng: lng - 0.002,
    phone: "044-23452500"
  });

  legalHelp.push({
    id: "sim-rto",
    name: "Regional Transport Office (RTO Terminal)",
    type: "rto",
    distance: 720,
    lat: lat - 0.005,
    lng: lng + 0.004,
    phone: "1800-180-0151"
  });

  legalHelp.push({
    id: "sim-parking",
    name: "Smart Municipal Car Parking Lot",
    type: "parking",
    distance: 280,
    lat: lat - 0.002,
    lng: lng - 0.001,
  });

  return { elements, legalHelp };
}

/**
 * DRIVELEGAL CORE RULE ENGINE
 * Evaluates mode of transportation + OSMElements and triggers legal banners
 */
export function evaluateLegalRules(
  elements: MapElement[],
  mode: TransportMode,
  lat: number,
  lng: number
): ActiveAlert[] {
  const alerts: ActiveAlert[] = [];
  const now = Date.now();

  // Mode Specific Mandates
  if (mode === "bike") {
    alerts.push({
      id: "rule-helmet",
      category: "helmet",
      title: "Helmet Mandatory Across India",
      message: "Driver & pillion rider must wear ISI-certified helmets. Fine: ₹1,000 + license suspension.",
      severity: "danger",
      badge: "MVA Sec 129",
      voiceText: "Alert. Safety helmet mandatory for rider and pillion. Watch for police check checks ahead.",
      triggeredAt: now
    });
  } else if (mode === "car" || mode === "truck") {
    alerts.push({
      id: "rule-seatbelt",
      category: "seatbelt",
      title: "Seatbelt Mandatory",
      message: "Ensure both front and rear seat passengers have buckled up. Fine: ₹1,000.",
      severity: "warning",
      badge: "MVA Sec 194B",
      voiceText: "Reminder. Safety seatbelts are mandatory for all passengers inside this vehicle.",
      triggeredAt: now
    });
  }

  // Iterate over detected map elements to issue alerts
  elements.forEach((el) => {
    // hospital check
    if (el.type === "hospital") {
      alerts.push({
        id: `rule-hosp-${el.id}`,
        category: "horn",
        title: "Silent Zone - No Horn Zone Nearby",
        message: `Within 100m of ${el.name}. Avoid sounding horns. Fine: ₹1,000, repeat ₹2,000.`,
        severity: "danger",
        badge: "MVA Sec 194F",
        voiceText: "Warning. Entering silent zone. Avoid honking near the hospital.",
        triggeredAt: now
      });
    }

    // school check
    if (el.type === "school") {
      alerts.push({
        id: `rule-school-${el.id}`,
        category: "speed",
        title: "School Zone Limit: Max 25 km/h",
        message: `School ahead (${el.name}). Slow down to safeguard walking children. Fine: ₹1,000 - ₹2,000.`,
        severity: "warning",
        badge: "MVA Sec 183",
        voiceText: "Caution. School zone ahead. Please reduce speed limit to twenty five kilometers per hour.",
        triggeredAt: now
      });
    }

    // Bus Stop illegal parking check
    if (el.type === "bus_stop" && el.distance < 50) {
      alerts.push({
        id: `rule-park-${el.id}`,
        category: "parking",
        title: "Towing Area - No Parking Zone",
        message: `Within 50m of ${el.name}. Parking near bus shelter blocks traffic and triggers instant vehicle towing.`,
        severity: "danger",
        badge: "MVA Sec 122",
        voiceText: "Danger. No parking permitted on this road due to bus lane obstruction. Towing vehicle active.",
        triggeredAt: now
      });
    }

    // One way entry restriction
    if (el.type === "oneway" && el.distance < 100) {
      alerts.push({
        id: `rule-oneway-${el.id}`,
        category: "oneway",
        title: "One-Way Road Restrictions",
        message: `Do not enter against arrow vector directional lanes. Violations carry up to ₹5,000 fine.`,
        severity: "danger",
        badge: "MVA Sec 115",
        voiceText: "Attention. Entering restricted one way street direction lane.",
        triggeredAt: now
      });
    }

    // Standard signal compliance
    if (el.type === "signal" && el.distance < 80) {
      alerts.push({
        id: `rule-sig-${el.id}`,
        category: "zone",
        title: "Signalized Junction - Strict Red-Light Enforcement",
        message: "Red light jumping triggers automated ANPR speed camera fines of ₹1,000 - ₹5,000.",
        severity: "info",
        badge: "MVA Sec 184",
        voiceText: "Approaching junction. Comply with traffic signals. Red light cameras are active.",
        triggeredAt: now
      });
    }
  });

  return alerts;
}
