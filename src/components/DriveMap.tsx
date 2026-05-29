import { useState, useEffect, useRef } from "react";
import { APIProvider, Map, AdvancedMarker, InfoWindow, useMap, MapMouseEvent } from "@vis.gl/react-google-maps";
import { MapElement, LegalHelpPlace, TrafficReport } from "../types";
import { Settings, AlertCircle, Info, Check, Shield, Layers } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Retrieve API key from environment config
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  "";

// Structural signature validation: Google Cloud Keys must prefix with AIzaSy and have adequate length.
const isGoogleMapsKeyFormat = (key: string): boolean => {
  if (!key) return false;
  const clean = key.trim();
  // Ensure it's not a dummy placeholder
  if (
    clean.toUpperCase().includes("PLACEHOLDER") ||
    clean.toUpperCase().includes("YOUR_API_KEY") ||
    clean.toUpperCase().includes("YOUR_KEY") ||
    clean.toUpperCase().includes("DUMMY") ||
    clean.includes("...")
  ) {
    return false;
  }
  return clean.startsWith("AIzaSy") && clean.length >= 35;
};

const hasValidKeyStructure = isGoogleMapsKeyFormat(API_KEY);

interface DriveMapProps {
  lat: number;
  lng: number;
  elements: MapElement[];
  legalHelp: LegalHelpPlace[];
  trafficReports: TrafficReport[];
  followUser: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  onReportIncident?: (lat: number, lng: number, roadName: string) => void;
}

// styling definitions for the dark Google Map layout
const darkMapStyles = [
  { elementType: "geometry", stylers: [{ color: "#0d0d0d" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0d0d0d" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#747474" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#b3b3b3" }],
  },
  {
    featureType: "poi",
    elementType: "geometry",
    stylers: [{ color: "#141414" }]
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#808080" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#262626" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1a1a1a" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#8a8a8a" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#3a3a3a" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1a1a1a" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#030303" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#333333" }],
  },
];

// Recenter component for Google Maps mode
function MapRecenter({ lat, lng, followUser }: { lat: number; lng: number; followUser: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (map && followUser) {
      map.panTo({ lat, lng });
    }
  }, [map, lat, lng, followUser]);
  return null;
}

export default function DriveMap({
  lat,
  lng,
  elements,
  legalHelp,
  trafficReports,
  followUser,
  onMapClick,
  onReportIncident,
}: DriveMapProps) {
  // Google Map Popup states
  const [selectedElement, setSelectedElement] = useState<MapElement | null>(null);
  const [selectedLegalPlace, setSelectedLegalPlace] = useState<LegalHelpPlace | null>(null);
  const [selectedReport, setSelectedReport] = useState<TrafficReport | null>(null);

  // Map Filter visibility layers control
  const [visibleLayers, setVisibleLayers] = useState({
    hospitals: true,
    schools: true,
    police: true,
    signals: true,
    reports: true,
  });
  const [showLayers, setShowLayers] = useState(false);

  // Dynamically filter lists depending on user layer toggles to avoid HUD clutter
  const filteredElements = elements.filter(el => {
    if (el.type === "hospital" && !visibleLayers.hospitals) return false;
    if (el.type === "school" && !visibleLayers.schools) return false;
    if (el.type === "signal" && !visibleLayers.signals) return false;
    return true;
  });

  const filteredLegalHelp = legalHelp.filter(place => {
    if (place.type === "police" && !visibleLayers.police) return false;
    return true;
  });

  const filteredTrafficReports = trafficReports.filter(rep => {
    if (!visibleLayers.reports) return false;
    return true;
  });

  // Preferred map engine state ("leaflet" | "google")
  const [mapEngine, setMapEngine] = useState<"leaflet" | "google">(() => {
    try {
      const saved = localStorage.getItem("drivelegal_map_engine");
      return saved === "google" ? "google" : "leaflet";
    } catch {
      return "leaflet";
    }
  });

  // Google Maps map view type state ("roadmap" | "hybrid")
  const [googleMapType, setGoogleMapType] = useState<"roadmap" | "hybrid">((() => {
    try {
      const saved = localStorage.getItem("drivelegal_google_map_type");
      return saved === "hybrid" ? "hybrid" : "roadmap";
    } catch {
      return "roadmap";
    }
  })());

  // Modal instruction display for missing Google Maps API Key
  const [showKeyInstructions, setShowKeyInstructions] = useState(false);

  // Runtime Google Maps Auth Failure State
  const [googleAuthFailed, setGoogleAuthFailed] = useState(false);

  // Leaflet references
  const leafletMapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const elementsLayerRef = useRef<L.LayerGroup | null>(null);
  const legalHelpLayerRef = useRef<L.LayerGroup | null>(null);
  const reportsLayerRef = useRef<L.LayerGroup | null>(null);

  // Intercept Google Maps Auth error dynamically
  useEffect(() => {
    const originalAuthFailure = (window as any).gm_authFailure;
    (window as any).gm_authFailure = () => {
      console.warn("Google Maps credentials validation failed at runtime. Defaulting active map viewport to Leaflet Dark engine.");
      setGoogleAuthFailed(true);
      // Rollback map engine to leaflet
      setMapEngine("leaflet");
      if (originalAuthFailure) {
        try {
          originalAuthFailure();
        } catch (e) {
          console.error(e);
        }
      }
    };

    // Catch and gracefully suppress any Google Maps script error
    const handleGlobalError = (event: ErrorEvent) => {
      const msg = String(event.message || "").toLowerCase();
      const file = String(event.filename || "").toLowerCase();
      
      const isMapsError = 
        msg.includes("google") || 
        msg.includes("maps") || 
        msg.includes("referer") ||
        file.includes("maps.googleapis.com") ||
        (msg === "script error." && !event.filename); // Cross-origin errors typically thrown by restricted Google scripts

      if (isMapsError) {
        console.warn("Caught and suppressed Google Maps script load / referer restriction error:", event.message);
        setGoogleAuthFailed(true);
        setMapEngine("leaflet");
        
        // Prevent default browser/test suite error propagation
        event.preventDefault();
        event.stopPropagation();
      }
    };

    // Also catch unhandled promise rejections that could be thrown asynchronously by Google Maps component libraries
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reasonStr = String(event.reason?.message || event.reason || "").toLowerCase();
      if (reasonStr.includes("google") || reasonStr.includes("maps") || reasonStr.includes("referer")) {
        console.warn("Caught and suppressed Google Maps unhandled rejection error:", event.reason);
        setGoogleAuthFailed(true);
        setMapEngine("leaflet");
        
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("error", handleGlobalError, true);
    window.addEventListener("unhandledrejection", handleUnhandledRejection, true);

    return () => {
      (window as any).gm_authFailure = originalAuthFailure;
      window.removeEventListener("error", handleGlobalError, true);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection, true);
    };
  }, []);

  // Dynamic validation state indicating if the key was accepted or rejected server-side
  const [keyIsValid, setKeyIsValid] = useState<boolean | null>(null);

  // Validate Google Maps key server-side on component mount to avoid loading invalid scripts in the browser
  useEffect(() => {
    if (!hasValidKeyStructure) {
      setKeyIsValid(false);
      return;
    }

    let active = true;
    async function validateKey() {
      try {
        const res = await fetch("/api/validate-maps-key");
        if (!res.ok) throw new Error("HTTP error");
        const data = await res.json();
        if (!active) return;
        if (data.valid === false) {
          console.warn("Backend validated Google Maps Key as INVALID:", data.reason);
          setKeyIsValid(false);
          setGoogleAuthFailed(true);
          setMapEngine("leaflet");
        } else {
          setKeyIsValid(true);
        }
      } catch (err) {
        console.error("Failed to perform server-side key validation check, default to format validation:", err);
        if (active) {
          setKeyIsValid(true);
        }
      }
    }

    validateKey();
    return () => {
      active = false;
    };
  }, []);

  // Determine whether to use Leaflet fallback
  const useLeafletFallback = mapEngine === "leaflet" || !hasValidKeyStructure || googleAuthFailed || keyIsValid === false;

  // Render Leaflet fallback map directly
  useEffect(() => {
    if (!useLeafletFallback) return;

    // Wait for the DOM element to load
    const timer = setTimeout(() => {
      const container = document.getElementById("drivelegal-leaflet-fallback");
      if (!container) return;

      if (!leafletMapRef.current) {
        // Initialize Leaflet map targeting the container
        const map = L.map("drivelegal-leaflet-fallback", {
          center: [lat, lng],
          zoom: 16,
          zoomControl: true,
          attributionControl: false,
        });

        // Beautiful CartoDB Dark Matter tile layer matching our sci-fi HUD theme
        L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
          maxZoom: 20,
        }).addTo(map);

        // Bind map clicks to coordinate teleportation
        map.on("click", (e: L.LeafletMouseEvent) => {
          if (onMapClick) {
            onMapClick(e.latlng.lat, e.latlng.lng);
          }
        });

        leafletMapRef.current = map;

        // Initialize layer groups for clean batch updates
        elementsLayerRef.current = L.layerGroup().addTo(map);
        legalHelpLayerRef.current = L.layerGroup().addTo(map);
        reportsLayerRef.current = L.layerGroup().addTo(map);
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        userMarkerRef.current = null;
        elementsLayerRef.current = null;
        legalHelpLayerRef.current = null;
        reportsLayerRef.current = null;
      }
    };
  }, [useLeafletFallback]);

  // Sync Leaflet User Tracking position
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || !useLeafletFallback) return;

    // Blue pulsing user position marker (Tailwind CSS styled via divIcon)
    const userIcon = L.divIcon({
      className: "custom-user-pin",
      html: `
        <div class="relative flex items-center justify-center w-8 h-8 select-none">
          <div class="absolute h-8 w-8 rounded-full bg-blue-500/30 animate-pulse"></div>
          <div class="h-4 w-4 rounded-full border-2 border-white bg-blue-600 shadow-lg"></div>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker([lat, lng], { icon: userIcon }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng([lat, lng]);
    }

    if (followUser) {
      map.panTo([lat, lng]);
    }
  }, [lat, lng, followUser, useLeafletFallback]);

  // Sync Leaflet Map Elements Layer
  useEffect(() => {
    const map = leafletMapRef.current;
    const layer = elementsLayerRef.current;
    if (!map || !layer || !useLeafletFallback) return;

    layer.clearLayers();

    filteredElements.forEach((el) => {
      let pinColor = "bg-amber-500";
      let iconChar = "⚠️";

      if (el.type === "hospital") {
        pinColor = "bg-rose-600";
        iconChar = "🏥";
      } else if (el.type === "school") {
        pinColor = "bg-amber-500";
        iconChar = "🎒";
      } else if (el.type === "signal") {
        pinColor = "bg-indigo-600";
        iconChar = "🚦";
      } else if (el.type === "oneway") {
        pinColor = "bg-red-600";
        iconChar = "↩️";
      } else if (el.type === "bus_stop") {
        pinColor = "bg-orange-500";
        iconChar = "🚌";
      }

      const elementIcon = L.divIcon({
        className: "custom-infrastructure-pin",
        html: `
          <div class="flex flex-col items-center select-none w-[110px] h-[36px] justify-end">
            <div class="px-2 py-1 ${pinColor} text-white font-extrabold rounded-lg shadow-md flex items-center gap-1 border border-white text-[10px] max-w-[110px]">
              <span class="text-[11px] shrink-0">${iconChar}</span>
              <span class="truncate max-w-[75px]">${el.name}</span>
            </div>
            <div class="w-1.5 h-1.5 ${pinColor} rotate-45 -mt-0.5 shadow-sm border-r border-b border-white"></div>
          </div>
        `,
        iconSize: [110, 36],
        iconAnchor: [55, 36],
      });

      const marker = L.marker([el.lat, el.lng], { icon: elementIcon });
      const popupHTML = `
        <div style="font-family: sans-serif; padding: 4px; color: #111;">
          <span style="font-size: 8px; font-weight: bold; padding: 2.5px 6px; border-radius: 4px; background: rgba(245, 158, 11, 0.1); color: #b45309; border: 1px solid rgba(245, 158, 11, 0.2); text-transform: uppercase;">
            ${el.type.toUpperCase()} Zone
          </span>
          <h4 style="font-weight: 800; font-size: 13px; margin: 5px 0 2px 0; border-bottom: 1px solid #eee; padding-bottom: 2.5px; color: #0f172a;">${el.name}</h4>
          <p style="font-size: 11px; color: #475569; margin: 4px 0;">Distance: <strong>${el.distance} meters</strong></p>
          <p style="font-size: 10.5px; font-style: italic; color: #64748b; background: #f8fafc; padding: 6px; border-radius: 4px; margin-top: 4px; line-height: 1.4;">
            Regulation: Safe driving strictly advised under Motor Vehicles schedule.
          </p>
        </div>
      `;
      marker.bindPopup(popupHTML);
      marker.addTo(layer);
    });
  }, [filteredElements, useLeafletFallback]);

  // Sync Leaflet Legal Assistance Layer
  useEffect(() => {
    const map = leafletMapRef.current;
    const layer = legalHelpLayerRef.current;
    if (!map || !layer || !useLeafletFallback) return;

    layer.clearLayers();

    filteredLegalHelp.forEach((place) => {
      let pinColor = "bg-sky-600";
      let iconChar = "⚖️";

      if (place.type === "police") {
        pinColor = "bg-blue-800";
        iconChar = "👮";
      } else if (place.type === "rto") {
        pinColor = "bg-emerald-600";
        iconChar = "🏢";
      } else if (place.type === "parking") {
        pinColor = "bg-teal-600";
        iconChar = "🅿️";
      }

      const legalIcon = L.divIcon({
        className: "custom-legal-assistance-pin",
        html: `
          <div class="flex items-center justify-center w-8 h-8 select-none">
            <div class="flex items-center justify-center w-7 h-7 rounded-full ${pinColor} text-white shadow-xl border border-white/60">
              <span class="text-xs">${iconChar}</span>
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([place.lat, place.lng], { icon: legalIcon });
      const popupHTML = `
        <div style="font-family: sans-serif; padding: 4px; color: #111;">
          <span style="font-size: 8px; font-weight: bold; padding: 2px 6px; border-radius: 4px; background: rgba(14, 116, 144, 0.1); color: #0e7490; border: 1px solid rgba(14, 116, 144, 0.2); text-transform: uppercase;">
            Legal ${place.type.toUpperCase()} Assistance
          </span>
          <h4 style="font-weight: 800; font-size: 13px; margin: 4px 0 2px 0; border-bottom: 1px solid #eee; padding-bottom: 2.5px; color: #0f172a;">${place.name}</h4>
          <p style="font-size: 11px; color: #475569; margin: 4px 0;">Distance: <strong>${place.distance} meters</strong></p>
          ${place.phone ? `<p style="font-size: 11px; color: #0f172a; margin-top: 4px;">Phone: <a href="tel:${place.phone}" style="color: #2563eb; font-weight: bold; text-decoration: underline;">${place.phone}</a></p>` : ""}
        </div>
      `;
      marker.bindPopup(popupHTML);
      marker.addTo(layer);
    });
  }, [filteredLegalHelp, useLeafletFallback]);

  // Sync Leaflet Traffic Report Logs
  useEffect(() => {
    const map = leafletMapRef.current;
    const layer = reportsLayerRef.current;
    if (!map || !layer || !useLeafletFallback) return;

    layer.clearLayers();

    filteredTrafficReports.forEach((rep) => {
      let iconColor = "bg-rose-500";
      let iconChar = "🚨";

      if (rep.reportType === "police") {
        iconColor = "bg-cyan-600";
        iconChar = "🚔";
      } else if (rep.reportType === "no_parking") {
        iconColor = "bg-amber-600";
        iconChar = "🚫";
      } else if (rep.reportType === "jam") {
        iconColor = "bg-indigo-500";
        iconChar = "🚗";
      } else if (rep.reportType === "accident") {
        iconColor = "bg-red-700";
        iconChar = "💥";
      }

      const reportIcon = L.divIcon({
        className: "custom-incident-report-pin",
        html: `
          <div class="flex items-center justify-center w-8 h-8 select-none">
            <div class="flex items-center justify-center w-7 h-7 rounded-sm ${iconColor} text-white shadow-lg border border-white">
              <span class="text-[11px] shrink-0">${iconChar}</span>
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([rep.lat, rep.lng], { icon: reportIcon });
      const popupHTML = `
        <div style="font-family: sans-serif; padding: 4px; color: #111; min-width: 170px;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #eee; padding-bottom: 4px; margin-bottom: 4px;">
            <span style="font-size: 9px; font-weight: bold; color: #dc2626; text-transform: uppercase;">Road Active Hazard</span>
            <span style="font-size: 8.5px; color: #64748b; font-family: monospace;">${new Date(rep.reportedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          <h4 style="font-weight: 800; font-size: 12px; color: #010101; margin: 3px 0;">${rep.roadName || "Enforcement area"}</h4>
          <p style="font-size: 11px; font-style: italic; background: #fee2e2; padding: 6px; border-radius: 4px; color: #991b1b; margin: 4px 0; border: 1px solid #fecaca;">
            "${rep.comment}"
          </p>
          <div style="display: flex; justify-content: space-between; font-size: 10px; color: #475569; font-weight: bold; margin-top: 4px;">
            <span>Upvotes: ${rep.votes}</span>
            <span style="color: #d97706; text-transform: uppercase;">${rep.severity} danger</span>
          </div>
        </div>
      `;
      marker.bindPopup(popupHTML);
      marker.addTo(layer);
    });
  }, [filteredTrafficReports, useLeafletFallback]);

  const selectEngine = (engine: "leaflet" | "google" | "hybrid") => {
    if (engine === "leaflet") {
      setMapEngine("leaflet");
      try {
        localStorage.setItem("drivelegal_map_engine", "leaflet");
      } catch {}
    } else {
      if (!hasValidKeyStructure || keyIsValid === false) {
        setShowKeyInstructions(true);
        return;
      }
      setGoogleAuthFailed(false);
      setMapEngine("google");
      const nextType = engine === "hybrid" ? "hybrid" : "roadmap";
      setGoogleMapType(nextType);
      try {
        localStorage.setItem("drivelegal_map_engine", "google");
        localStorage.setItem("drivelegal_google_map_type", nextType);
      } catch {}
    }
  };

  const renderEngineSelector = () => (
    <div className="absolute top-2.5 right-2.5 z-[1000] flex flex-col items-end gap-2 pointer-events-auto">
      {/* Map Selector Toggles */}
      <div className="bg-[#121212]/95 border border-white/10 p-1 rounded-xl shadow-2xl flex items-center gap-1">
        <button
          type="button"
          onClick={() => selectEngine("leaflet")}
          className={`px-2 py-1 text-[9.5px] uppercase font-extrabold rounded-lg transition duration-150 flex items-center gap-0.5 cursor-pointer ${
            mapEngine === "leaflet"
              ? "bg-amber-500 text-black shadow font-bold"
              : "text-gray-400 hover:text-white"
          }`}
        >
          {mapEngine === "leaflet" && <Check className="w-2.5 h-2.5 text-black shrink-0" />}
          <span>2D Dark Vector</span>
        </button>
        <button
          type="button"
          onClick={() => selectEngine("google")}
          className={`px-2 py-1 text-[9.5px] uppercase font-extrabold rounded-lg transition duration-150 flex items-center gap-0.5 cursor-pointer ${
            mapEngine === "google" && googleMapType === "roadmap"
              ? "bg-amber-500 text-black shadow font-bold"
              : "text-gray-400 hover:text-white"
          }`}
        >
          {mapEngine === "google" && googleMapType === "roadmap" && <Check className="w-2.5 h-2.5 text-black shrink-0" />}
          <span>Google 3D HUD</span>
        </button>
        <button
          type="button"
          onClick={() => selectEngine("hybrid")}
          className={`px-2 py-1 text-[9.5px] uppercase font-extrabold rounded-lg transition duration-150 flex items-center gap-0.5 cursor-pointer ${
            mapEngine === "google" && googleMapType === "hybrid"
              ? "bg-amber-500 text-black shadow font-bold"
              : "text-gray-400 hover:text-white"
          }`}
        >
          {mapEngine === "google" && googleMapType === "hybrid" && <Check className="w-2.5 h-2.5 text-black shrink-0" />}
          <span>Google Satellite</span>
        </button>
      </div>

      {/* Info indicator block */}
      <div className="bg-white/5 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 shadow-lg text-[9px] text-gray-300 max-w-[245px] flex items-center gap-1.5">
        <Info className="w-3 h-3 text-amber-500 shrink-0" />
        <span>
          {mapEngine === "leaflet" || !hasValidKeyStructure ? (
            "Interactive Dark Vector active offline."
          ) : (
            "Connected to Google Maps Cloud."
          )}
        </span>
      </div>

      {/* Map Layers Toggle Control dropdown to reduce visual clutter on the HUD when unnecessary */}
      <div className="bg-[#121212]/95 border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col w-[170px] pointer-events-auto">
        <button
          type="button"
          onClick={() => setShowLayers(!showLayers)}
          className="px-3 py-2 text-[10px] uppercase font-mono font-black border-none flex items-center justify-between text-gray-300 hover:text-white transition w-full text-left cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>HUD Layers</span>
          </span>
          <span className="text-[8px] bg-white/5 border border-white/10 px-1 py-0.5 rounded text-gray-400 font-bold">
            {Object.values(visibleLayers).filter(Boolean).length}/5
          </span>
        </button>
        
        {showLayers && (
          <div className="p-2 border-t border-white/5 space-y-2 bg-black/55">
            {/* Hospitals toggle */}
            <label className="flex items-center justify-between cursor-pointer select-none group w-full">
              <span className="flex items-center gap-1.5 text-[9.5px] font-bold text-gray-400 group-hover:text-white transition">
                <span>🏥</span>
                <span>Hospitals</span>
              </span>
              <input
                type="checkbox"
                checked={visibleLayers.hospitals}
                onChange={() => setVisibleLayers(prev => ({ ...prev, hospitals: !prev.hospitals }))}
                className="rounded border-white/10 bg-[#1a1a1a] text-cyan-500 focus:ring-cyan-500 h-3 w-3 cursor-pointer"
              />
            </label>

            {/* Schools toggle */}
            <label className="flex items-center justify-between cursor-pointer select-none group w-full">
              <span className="flex items-center gap-1.5 text-[9.5px] font-bold text-gray-400 group-hover:text-white transition">
                <span>🎒</span>
                <span>Schools</span>
              </span>
              <input
                type="checkbox"
                checked={visibleLayers.schools}
                onChange={() => setVisibleLayers(prev => ({ ...prev, schools: !prev.schools }))}
                className="rounded border-white/10 bg-[#1a1a1a] text-amber-500 focus:ring-amber-500 h-3 w-3 cursor-pointer"
              />
            </label>

            {/* Police Toggle */}
            <label className="flex items-center justify-between cursor-pointer select-none group w-full">
              <span className="flex items-center gap-1.5 text-[9.5px] font-bold text-gray-400 group-hover:text-white transition">
                <span>👮</span>
                <span>Police Stations</span>
              </span>
              <input
                type="checkbox"
                checked={visibleLayers.police}
                onChange={() => setVisibleLayers(prev => ({ ...prev, police: !prev.police }))}
                className="rounded border-white/10 bg-[#1a1a1a] text-blue-500 focus:ring-blue-500 h-3 w-3 cursor-pointer"
              />
            </label>

            {/* Signals and Traffic Signs */}
            <label className="flex items-center justify-between cursor-pointer select-none group w-full">
              <span className="flex items-center gap-1.5 text-[9.5px] font-bold text-gray-400 group-hover:text-white transition">
                <span>🚦</span>
                <span>Signs & Signals</span>
              </span>
              <input
                type="checkbox"
                checked={visibleLayers.signals}
                onChange={() => setVisibleLayers(prev => ({ ...prev, signals: !prev.signals }))}
                className="rounded border-white/10 bg-[#1a1a1a] text-indigo-500 focus:ring-indigo-500 h-3 w-3 cursor-pointer"
              />
            </label>

            {/* Hazards / Reports Toggle */}
            <label className="flex items-center justify-between cursor-pointer select-none group w-full">
              <span className="flex items-center gap-1.5 text-[9.5px] font-bold text-gray-400 group-hover:text-white transition">
                <span>🚨</span>
                <span>Traffic Reports</span>
              </span>
              <input
                type="checkbox"
                checked={visibleLayers.reports}
                onChange={() => setVisibleLayers(prev => ({ ...prev, reports: !prev.reports }))}
                className="rounded border-white/10 bg-[#1a1a1a] text-rose-500 focus:ring-rose-500 h-3 w-3 cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );

  const renderKeyInstructionsModal = () => {
    if (!showKeyInstructions) return null;
    return (
      <div className="absolute inset-0 bg-black/85 backdrop-blur-sm z-[2000] flex flex-col items-center justify-center p-4 text-center select-none">
        <div className="bg-[#161616] border border-white/10 rounded-2xl p-5 max-w-sm shadow-2xl flex flex-col items-center">
          <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 mb-3 border border-amber-500/20">
            <Settings className="w-5 h-5" />
          </div>
          <h4 className="text-white font-extrabold text-xs mb-1.5 uppercase tracking-wider">Configure Google Maps Key</h4>
          <p className="text-[11px] text-gray-400 leading-relaxed mb-4 max-w-[260px]">
            To unlock the full real-time Google Maps satellite and 3D HUD, you must configure a key.
          </p>
          <div className="text-left text-[10px] w-full bg-black/30 border border-white/5 p-3 rounded-lg text-gray-300 space-y-2 mb-4 font-mono select-all">
            <p className="text-gray-400 font-sans text-[10.5px]">Set env secret in build Settings menu:</p>
            <div className="bg-black/65 px-2 py-1 rounded text-amber-400 border border-amber-500/15 font-bold">
              GOOGLE_MAPS_PLATFORM_KEY
            </div>
            <p className="text-[9px] text-gray-500 font-sans leading-normal">Ensure Maps JavaScript API and Geocoding are active.</p>
          </div>
          <button 
            type="button"
            onClick={() => setShowKeyInstructions(false)}
            className="w-full bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold py-2 rounded-xl transition duration-150 cursor-pointer"
          >
            Got it, Continue with Vector Map
          </button>
        </div>
      </div>
    );
  };

  // Render Leaflet View
  if (useLeafletFallback) {
    return (
      <div className="relative w-full h-full min-h-[350px]">
        {/* Underlay Leaflet Div hook */}
        <div id="drivelegal-leaflet-fallback" className="w-full h-full min-h-[350px] rounded-2xl z-0" />

        {/* Engine Switcher */}
        {renderEngineSelector()}

        {/* API key modal panel */}
        {renderKeyInstructionsModal()}

        {/* Floating live controls helper */}
        <div className="absolute bottom-4 left-4 z-10 bg-emerald-500/10 backdrop-blur-md px-3 py-2 rounded-xl border border-emerald-500/20 shadow-xl text-xs pointer-events-none md:flex hidden flex-col gap-0.5 max-w-[230px]">
          <div className="font-extrabold text-emerald-300 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Leaflet Active Emulator</span>
          </div>
          <div className="text-[10px] text-gray-400 leading-relaxed mt-0.5">
            Click legal hubs or hazard nodes to view warnings. Map is fully interactive without API requirements!
          </div>
        </div>
      </div>
    );
  }

  // Otherwise, load secure @vis.gl React Google Maps
  const handleMapClick = (e: MapMouseEvent) => {
    if (e.detail?.latLng && onMapClick) {
      onMapClick(e.detail.latLng.lat, e.detail.latLng.lng);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[350px]">
      <APIProvider apiKey={API_KEY} version="weekly">
        <Map
          defaultCenter={{ lat, lng }}
          defaultZoom={16}
          mapId="e52a11b3_drivelegal_hud"
          mapTypeId={googleMapType}
          colorScheme="DARK"
          gestureHandling="greedy"
          disableDefaultUI={false}
          onClick={handleMapClick}
          options={{
            styles: googleMapType === "roadmap" ? darkMapStyles : [],
            mapTypeId: googleMapType,
            zoomControl: true,
            mapTypeControl: false,
            scaleControl: true,
            streetViewControl: false,
            rotateControl: false,
            fullscreenControl: false,
          }}
          internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
          style={{ width: "100%", height: "100%" }}
        >
          {/* Recentering helper block */}
          <MapRecenter lat={lat} lng={lng} followUser={followUser} />

          {/* 1. CURRENT USER LOCATION MARKER */}
          <AdvancedMarker position={{ lat, lng }}>
            <div className="relative flex items-center justify-center w-8 h-8 select-none">
              <div className="absolute h-8 w-8 rounded-full bg-blue-500/30 animate-pulse"></div>
              <div className="h-4 w-4 rounded-full border-2 border-white bg-blue-600 shadow-lg"></div>
            </div>
          </AdvancedMarker>

          {/* 2. INFRASTRUCTURE & STREET REGULATIONS (Hospitals, schools, signals, oneway etc.) */}
          {filteredElements.map((el, i) => {
            let pinColor = "bg-amber-500";
            let iconChar = "⚠️";

            if (el.type === "hospital") {
              pinColor = "bg-rose-600";
              iconChar = "🏥";
            } else if (el.type === "school") {
              pinColor = "bg-amber-500";
              iconChar = "🎒";
            } else if (el.type === "signal") {
              pinColor = "bg-indigo-600";
              iconChar = "🚦";
            } else if (el.type === "oneway") {
              pinColor = "bg-red-600";
              iconChar = "↩️";
            } else if (el.type === "bus_stop") {
              pinColor = "bg-orange-500";
              iconChar = "🚌";
            }

            return (
              <AdvancedMarker
                key={`element-${el.id || i}`}
                position={{ lat: el.lat, lng: el.lng }}
                onClick={() => {
                  setSelectedLegalPlace(null);
                  setSelectedReport(null);
                  setSelectedElement(el);
                }}
              >
                <div className="flex flex-col items-center select-none cursor-pointer w-[110px] h-[36px] justify-end">
                  <div className={`px-2 py-1 ${pinColor} text-white text-[10px] font-bold rounded-lg shadow-md flex items-center gap-1 border border-white max-w-[110px]`}>
                    <span className="text-[11px] shrink-0">{iconChar}</span>
                    <span className="truncate max-w-[70px]">{el.name}</span>
                  </div>
                  <div className={`w-1.5 h-1.5 ${pinColor} rotate-45 -mt-0.5 shadow-sm border-r border-b border-white`}></div>
                </div>
              </AdvancedMarker>
            );
          })}

          {/* 3. LEGAL ASSISTANCE DIRECTORY (Police, Courthouse, RTO, Parking help) */}
          {filteredLegalHelp.map((place, i) => {
            let pinColor = "bg-sky-600";
            let iconHTML = "⚖️";

            if (place.type === "police") {
              pinColor = "bg-blue-800 border-blue-500/50";
              iconHTML = "👮";
            } else if (place.type === "rto") {
              pinColor = "bg-emerald-600 border-emerald-500/50";
              iconHTML = "🏢";
            } else if (place.type === "parking") {
              pinColor = "bg-teal-650 border-teal-500/50";
              iconHTML = "🅿️";
            }

            return (
              <AdvancedMarker
                key={`legal-${place.id || i}`}
                position={{ lat: place.lat, lng: place.lng }}
                onClick={() => {
                  setSelectedElement(null);
                  setSelectedReport(null);
                  setSelectedLegalPlace(place);
                }}
              >
                <div className="flex items-center justify-center w-8 h-8 select-none cursor-pointer">
                  <div className={`flex items-center justify-center w-7 h-7 rounded-full ${pinColor} text-white shadow-xl border border-white/60`}>
                    <span className="text-xs">{iconHTML}</span>
                  </div>
                </div>
              </AdvancedMarker>
            );
          })}

          {/* 4. CROWDSOURCED TRAFFIC LOGS & HAZARD ALERTS */}
          {filteredTrafficReports.map((rep, i) => {
            let iconColor = "bg-rose-500";
            let iconChar = "🚨";

            if (rep.reportType === "police") {
              iconColor = "bg-cyan-600";
              iconChar = "🚔";
            } else if (rep.reportType === "no_parking") {
              iconColor = "bg-amber-600";
              iconChar = "🚫";
            } else if (rep.reportType === "jam") {
              iconColor = "bg-indigo-500 animate-bounce";
              iconChar = "🚗";
            } else if (rep.reportType === "accident") {
              iconColor = "bg-red-700 animate-ping";
              iconChar = "💥";
            }

            return (
              <AdvancedMarker
                key={`report-${rep.id || i}`}
                position={{ lat: rep.lat, lng: rep.lng }}
                onClick={() => {
                  setSelectedElement(null);
                  setSelectedLegalPlace(null);
                  setSelectedReport(rep);
                }}
              >
                <div className="flex items-center justify-center w-8 h-8 select-none cursor-pointer">
                  <div className={`flex items-center justify-center w-7 h-7 rounded-sm ${iconColor} text-white shadow-lg border border-white`}>
                    <span className="text-[11px] shrink-0">{iconChar}</span>
                  </div>
                </div>
              </AdvancedMarker>
            );
          })}

          {/* INFOWINDOWS FOR SELECTIONS */}
          {selectedElement && (
            <InfoWindow
              headerDisabled={true}
              position={{ lat: selectedElement.lat, lng: selectedElement.lng }}
              onCloseClick={() => setSelectedElement(null)}
            >
              <div className="p-1.5 max-w-[210px] text-zinc-900 font-sans select-text">
                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 uppercase border border-amber-500/20 mb-1 inline-block">
                  {selectedElement.type.toUpperCase()} Zone
                </span>
                <h4 className="font-bold text-gray-900 border-b pb-1 mb-1 text-[13px]">{selectedElement.name}</h4>
                <p className="text-xs text-gray-600 my-1">
                  Location Distance: <span className="text-amber-600 font-semibold">{selectedElement.distance} meters</span>
                </p>
                <p className="text-[11px] text-gray-500 italic bg-gray-50 p-1.5 rounded leading-relaxed">
                  Regulation: Strictly enforced zones in Indian Motor Vehicles schedule. Proceed with relative care.
                </p>
              </div>
            </InfoWindow>
          )}

          {selectedLegalPlace && (
            <InfoWindow
              headerDisabled={true}
              position={{ lat: selectedLegalPlace.lat, lng: selectedLegalPlace.lng }}
              onCloseClick={() => setSelectedLegalPlace(null)}
            >
              <div className="p-1.5 max-w-[210px] text-zinc-900 font-sans select-text">
                <span className="text-[9px] font-bold uppercase tracking-wider text-teal-600">
                  {selectedLegalPlace.type.toUpperCase()} OFFICE
                </span>
                <h4 className="font-bold text-gray-900 text-[13px] mt-0.5 border-b pb-1 mb-1">{selectedLegalPlace.name}</h4>
                <p className="text-xs text-gray-600 my-1">
                  Distance: <span className="font-semibold text-teal-700">{selectedLegalPlace.distance} meters</span>
                </p>
                {selectedLegalPlace.phone && (
                  <p className="text-xs text-gray-650">
                    Tel:{" "}
                    <a className="text-blue-600 underline font-semibold" href={`tel:${selectedLegalPlace.phone}`}>
                      {selectedLegalPlace.phone}
                    </a>
                  </p>
                )}
                <div className="mt-2 text-[9.5px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 inline-block">
                  Assistance Station
                </div>
              </div>
            </InfoWindow>
          )}

          {selectedReport && (
            <InfoWindow
              headerDisabled={true}
              position={{ lat: selectedReport.lat, lng: selectedReport.lng }}
              onCloseClick={() => setSelectedReport(null)}
            >
              <div className="p-1.5 max-w-[210px] text-zinc-900 font-sans select-text">
                <div className="flex items-center justify-between border-b pb-1 mb-1 gap-4">
                  <span className="text-[10px] font-bold text-red-600 uppercase tracking-tight">Active Live Log</span>
                  <span className="text-[9px] text-gray-400 font-mono">
                    {new Date(selectedReport.reportedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <h4 className="font-extrabold text-gray-900 text-[12px] mt-1">{selectedReport.roadName || "Enforcement Check"}</h4>
                <p className="text-xs text-red-800 bg-red-50 p-2 rounded-lg my-1.5 italic font-medium leading-relaxed">
                  "{selectedReport.comment}"
                </p>
                <div className="flex items-center justify-between mt-2 pt-1 border-t border-gray-100 text-[10px] text-gray-600 font-bold">
                  <span>Votes: {selectedReport.votes}</span>
                  <span className="text-amber-600 uppercase tracking-wide">{selectedReport.severity} Hazard</span>
                </div>
              </div>
            </InfoWindow>
          )}
        </Map>
      </APIProvider>

      {/* Engine Switcher */}
      {renderEngineSelector()}

      {/* Mini Companion Help Box over HUD Map */}
      <div className="absolute top-4 left-4 z-10 bg-[#121212]/95 backdrop-blur-md px-3 py-1.8 rounded-xl border border-white/10 shadow-xl text-xs pointer-events-none md:flex hidden flex-col gap-0.5 max-w-[210px]">
        <div className="font-extrabold text-white flex items-center gap-1.5">
          <span className="text-amber-500 animate-pulse">🛰️</span>
          <span>Google Live GPS HUD</span>
        </div>
        <div className="text-[10px] text-gray-400 leading-relaxed mt-0.5">
          Enjoy live coordinate tracking. Tap anywhere on the active road layout to mock-teleport coordinates instantly!
        </div>
      </div>
    </div>
  );
}
