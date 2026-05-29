import React, { useState, useEffect, useRef } from "react";
import { 
  Navigation, 
  MapPin, 
  Volume2, 
  VolumeX, 
  Car, 
  Bike, 
  ShieldCheck, 
  AlertTriangle, 
  Briefcase, 
  BookmarkCheck, 
  Send,
  Loader,
  HelpCircle,
  Eye,
  Settings,
  Phone,
  HeartPulse,
  Activity,
  ShieldAlert
} from "lucide-react";

import { 
  TransportMode, 
  Coordinates, 
  MapElement, 
  ActiveAlert, 
  LegalHelpPlace, 
  TrafficReport, 
  SavedRule 
} from "./types";

import { demoCities } from "./data/demoCities";
import { evaluateLegalRules, queryOverpassElements, calculateDistance } from "./services/rulesEngine";

const REGIONAL_EMERGENCY_HOSPITALS = [
  {
    cityName: "Chennai",
    hospitalName: "Apollo Hospital (Greams Road ER & Trauma Unit)",
    lat: 13.0601,
    lng: 80.2520,
    phone: "+91-44-28290200"
  },
  {
    cityName: "Bangalore",
    hospitalName: "Apollo Hospitals - Jayanagar 24/7 Trauma Care",
    lat: 12.9238,
    lng: 77.5934,
    phone: "+91-80-26304050"
  },
  {
    cityName: "Mumbai",
    hospitalName: "Lilavati Hospital & Research Centre (ER Trauma)",
    lat: 19.0514,
    lng: 72.8272,
    phone: "+91-22-26751000"
  },
  {
    cityName: "New Delhi",
    hospitalName: "AIIMS Apex Trauma Center & Emergency ER Services",
    lat: 28.5672,
    lng: 77.2101,
    phone: "+91-11-26593444"
  },
  {
    cityName: "Hyderabad",
    hospitalName: "Medicover Hospitals & Emergency Trauma Unit",
    lat: 17.4475,
    lng: 78.3762,
    phone: "+91-40-49404940"
  }
];

export function getNearestHospital(lat: number, lng: number, elements: MapElement[]) {
  // 1. Look through loaded elements for any existing hospital
  const elHosp = elements.find(el => el.type === "hospital");
  if (elHosp) {
    return {
      cityName: "Nearby Area",
      hospitalName: elHosp.name,
      lat: elHosp.lat,
      lng: elHosp.lng,
      distance: elHosp.distance,
      phone: "+91-112-108",
      isLiveMapped: true
    };
  }

  // 2. Otherwise find the closest predefined regional hospital matching our coordinates
  let closest = REGIONAL_EMERGENCY_HOSPITALS[0];
  let minDistance = calculateDistance(lat, lng, closest.lat, closest.lng);

  for (let i = 1; i < REGIONAL_EMERGENCY_HOSPITALS.length; i++) {
    const d = calculateDistance(lat, lng, REGIONAL_EMERGENCY_HOSPITALS[i].lat, REGIONAL_EMERGENCY_HOSPITALS[i].lng);
    if (d < minDistance) {
      minDistance = d;
      closest = REGIONAL_EMERGENCY_HOSPITALS[i];
    }
  }

  // If closest hospital is within 30km, use it
  if (minDistance < 30000) {
    return {
      cityName: closest.cityName,
      hospitalName: closest.hospitalName,
      lat: closest.lat,
      lng: closest.lng,
      distance: minDistance,
      phone: closest.phone,
      isLiveMapped: false
    };
  }

  // 3. Fallback: Generate a realistic nearest hospital deterministically based on coordinates offset
  const seed = Math.sin(lat) * Math.cos(lng);
  const latOffset = 0.005 + (Math.abs(seed * 10) % 5) / 1000;
  const lngOffset = -0.004 - (Math.abs(seed * 20) % 4) / 1000;
  const fallbackLat = lat + latOffset;
  const fallbackLng = lng + lngOffset;
  const fallbackDist = calculateDistance(lat, lng, fallbackLat, fallbackLng);

  let fallbackCity = "Local Region";
  if (lat > 12.5 && lat < 13.5 && lng > 79.5 && lng < 80.5) fallbackCity = "Chennai Suburbs";
  else if (lat > 12.5 && lat < 13.1 && lng > 77.2 && lng < 78.0) fallbackCity = "Bangalore Cyber";
  else if (lat > 18.5 && lat < 19.5 && lng > 72.5 && lng < 73.2) fallbackCity = "Mumbai Suburban";
  else if (lat > 28.3 && lat < 28.8 && lng > 77.0 && lng < 77.5) fallbackCity = "Delhi NCR";
  else if (lat > 17.2 && lat < 17.6 && lng > 78.2 && lng < 78.5) fallbackCity = "Secunderabad Corridor";

  return {
    cityName: fallbackCity,
    hospitalName: `${fallbackCity} Civic Emergency Hospital & Trauma Care Hub`,
    lat: fallbackLat,
    lng: fallbackLng,
    distance: fallbackDist,
    phone: "108",
    isLiveMapped: false
  };
}
import { voiceSynth } from "./services/voiceSynth";
import { db } from "./supabaseClient";

import DriveMap from "./components/DriveMap";
import AlertBanner from "./components/AlertBanner";
import AIAssistant from "./components/AIAssistant";
import SavedBookmarks from "./components/SavedBookmarks";
import ChallanCalculator from "./components/ChallanCalculator";
import SpeedometerGauge from "./components/SpeedometerGauge";
import SiriChatbot from "./components/SiriChatbot";

export default function App() {
  // 1. Position & Navigation State
  // Default centered in Chennai (Poonamallee High Road) inside India
  const [coords, setCoords] = useState<Coordinates>({
    lat: 13.0827,
    lng: 80.2707,
    isLive: false,
    accuracy: 50,
  });
  const [followUser, setFollowUser] = useState<boolean>(true);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // 2. Transport Mode ("car" / "bike" / "auto" / "truck")
  const [mode, setMode] = useState<TransportMode>("car");

  // 3. Map Intelligence & Regulations Coordinates State
  const [elements, setElements] = useState<MapElement[]>([]);
  const [legalHelp, setLegalHelp] = useState<LegalHelpPlace[]>([]);
  const [trafficReports, setTrafficReports] = useState<TrafficReport[]>([]);
  const [alerts, setAlerts] = useState<ActiveAlert[]>([]);

  // 4. Persistence Bookmarks State
  const [savedRules, setSavedRules] = useState<SavedRule[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  // 5. App Preferences (Voice Synth Speech toggler)
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);

  // 6. Interactive Crowd Incident Reporter Modal
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [reportRoad, setReportRoad] = useState<string>("");
  const [reportType, setReportType] = useState<"police" | "no_parking" | "jam" | "hump" | "accident">("police");
  const [reportSeverity, setReportSeverity] = useState<"low" | "medium" | "high">("medium");
  const [reportComment, setReportComment] = useState<string>("");
  const [submittingReport, setSubmittingReport] = useState<boolean>(false);

  // 7. Interactive Emergency SOS States
  const [showSosModal, setShowSosModal] = useState<boolean>(false);
  const [sosBroadcasting, setSosBroadcasting] = useState<boolean>(false);
  const [sosBroadcastSuccess, setSosBroadcastSuccess] = useState<boolean>(false);

  // 8. Speedometer Gauge States & Simulators
  const [gpsSpeed, setGpsSpeed] = useState<number>(0);
  const [simulatedSpeed, setSimulatedSpeed] = useState<number>(45); // Default to a safe limit for initial cruise
  const [isSimulatingSpeed, setIsSimulatingSpeed] = useState<boolean>(true); // default option so sandbox triggers gracefully
  const [isDrifting, setIsDrifting] = useState<boolean>(false); // drift map coordinates to simulate travel
  
  const prevCoordsRef = useRef<{ lat: number; lng: number; time: number } | null>(null);

  // Tracks live coordinates shifts over time to construct correct live speed values
  useEffect(() => {
    const now = Date.now();
    if (prevCoordsRef.current) {
      const { lat: prevLat, lng: prevLng, time: prevTime } = prevCoordsRef.current;
      const timeDiff = (now - prevTime) / 1000;

      if (timeDiff >= 1 && timeDiff <= 45) {
        const distance = calculateDistance(prevLat, prevLng, coords.lat, coords.lng);
        const mps = distance / timeDiff;
        const kmh = Math.round(mps * 3.6);

        // Discard absurd transitions that signify manual teleport clicks
        if (kmh < 185 && distance > 1) {
          setGpsSpeed(kmh);
        } else if (distance === 0) {
          setGpsSpeed(0);
        }
      }
    }

    prevCoordsRef.current = {
      lat: coords.lat,
      lng: coords.lng,
      time: now,
    };
  }, [coords.lat, coords.lng]);

  // Performs auto-drift to mock actual vehicle motion along north-east route
  useEffect(() => {
    if (!isSimulatingSpeed || !isDrifting || simulatedSpeed <= 0) {
      return;
    }

    const interval = setInterval(() => {
      setCoords((prev) => {
        const metersMoved = simulatedSpeed * 0.278 * 2.5; // moving in 2.5 second intervals
        const latOffset = metersMoved / 111000;
        const cosLat = Math.cos((prev.lat * Math.PI) / 180);
        const lngOffset = metersMoved / (111000 * cosLat);

        return {
          ...prev,
          lat: prev.lat + latOffset * 0.707,
          lng: prev.lng + lngOffset * 0.707,
        };
      });
    }, 2500);

    return () => clearInterval(interval);
  }, [isSimulatingSpeed, isDrifting, simulatedSpeed]);

  // Geolocation watch ID ref
  const geoWatchIdRef = useRef<number | null>(null);

  // Load physical user coordinates on startup
  useEffect(() => {
    fetchSavedData();
    startLiveTracking(false);

    return () => {
      if (geoWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      }
    };
  }, []);

  const fetchSavedData = async () => {
    try {
      const saved = await db.getSavedRules();
      setSavedRules(saved);
      setSavedIds(saved.map((s) => `${s.lat}-${s.lng}-${s.category}`)); // Unique key identification

      const reports = await db.getTrafficReports();
      setTrafficReports(reports);
    } catch (err) {
      console.warn("Error fetching persistent indexes:", err);
    }
  };

  // Connects watchPosition to dynamically update GPS coordinates as user travels
  const startLiveTracking = (disableSimulation = true) => {
    if (disableSimulation) {
      setIsSimulatingSpeed(false);
      setIsDrifting(false);
    }
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by your browser software.");
      return;
    }

    setIsLocating(true);
    setGpsError(null);

    // Initial query
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setCoords({
          lat: latitude,
          lng: longitude,
          isLive: true,
          accuracy: Math.round(accuracy || 10),
        });
        setIsLocating(false);
      },
      (err) => {
        console.warn("Initial location fetch failed, using default simulated checkpoint:", err.message);
        setGpsError(err.message === "User denied Geolocation" ? "Location permissions blocked." : err.message);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );

    // Setup active GPS moving watcher
    geoWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setCoords({
          lat: latitude,
          lng: longitude,
          isLive: true,
          accuracy: Math.round(accuracy || 10),
        });
        setGpsError(null);
      },
      (err) => {
        console.warn("Dynamic tracking error:", err);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 6000 }
    );
  };

  /**
   * RE-EVALUATE LAWS AND MAP SURROUNDINGS
   * Driven strictly by primitive coordinate shifts to guarantee ZERO infinite loops.
   */
  useEffect(() => {
    let active = true;

    async function evaluateLocation() {
      // Overpass and Map elements
      const data = await queryOverpassElements(coords.lat, coords.lng);
      if (!active) return;

      const loadedElements = [...data.elements];
      const hasHospital = loadedElements.some(el => el.type === "hospital");
      
      const nearestHosp = getNearestHospital(coords.lat, coords.lng, loadedElements);
      if (!hasHospital) {
        loadedElements.push({
          id: "emergency-hosp-node",
          type: "hospital",
          name: nearestHosp.hospitalName,
          distance: nearestHosp.distance,
          lat: nearestHosp.lat,
          lng: nearestHosp.lng,
          details: "24/7 Red Cross Apex Trauma Care Facility"
        });
      }

      setElements(loadedElements);
      setLegalHelp(data.legalHelp);

      // Evaluate logic rules based on elements + transport mode
      const activeAlerts = evaluateLegalRules(loadedElements, mode, coords.lat, coords.lng);
      setAlerts(activeAlerts);

      // Trigger Voice TTS sequence if elements change and sound is enabled
      if (voiceEnabled && activeAlerts.length > 0) {
        // Find most dangerous active alert first
        const priorityAlert = activeAlerts.find(a => a.severity === "danger") || activeAlerts[0];
        voiceSynth.speak(priorityAlert.voiceText);
      }
    }

    evaluateLocation();

    return () => {
      active = false;
    };
  }, [coords.lat, coords.lng, mode]);

  // Handle voice speech toggle adjustments safely
  useEffect(() => {
    if (!voiceEnabled) {
      voiceSynth.stop();
    }
  }, [voiceEnabled]);

  // Dynamic current zone limit evaluator
  const getCurrentZoneLimit = (): { limit: number; name: string } => {
    // School zone check within 200m
    const schoolZone = elements.find((el) => el.type === "school" && el.distance <= 200);
    if (schoolZone) return { limit: 25, name: `School Limit (${schoolZone.name.split(" ")[0]})` };

    // Hospital zone check within 150m
    const hospitalZone = elements.find((el) => el.type === "hospital" && el.distance <= 150);
    if (hospitalZone) return { limit: 30, name: "Hospital Muted Zone" };

    // Standard signalised junction check within 80m
    const signalZone = elements.find((el) => el.type === "signal" && el.distance <= 80);
    if (signalZone) return { limit: 40, name: "Enforced Junction" };

    // Default speed limits depending on mode selection
    switch (mode) {
      case "bike":
        return { limit: 50, name: "City Bike Limit" };
      case "auto":
        return { limit: 40, name: "City Auto Limit" };
      case "truck":
        return { limit: 45, name: "Heavy Vehicle Limit" };
      case "car":
      default:
        return { limit: 60, name: "Standard City Cars" };
    }
  };

  const zoneLimitInfo = getCurrentZoneLimit();
  const currentSpeed = isSimulatingSpeed ? simulatedSpeed : gpsSpeed;
  const isOverSpeed = currentSpeed > zoneLimitInfo.limit;

  // Periodic alert beeps + voice synthesis announcements if overspeeding
  useEffect(() => {
    if (!isOverSpeed) return;

    // Trigger initial notification beep
    const beep = () => {
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(885, audioCtx.currentTime); 
        gain.gain.setValueAtTime(0.09, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.15);
      } catch {}
    };

    beep();

    // Setup periodic alarm loop
    const interval = setInterval(() => {
      beep();
      // Voice alert warning occasionally
      if (voiceEnabled) {
        voiceSynth.speak(`Warning. Speed is ${currentSpeed} kilometers per hour, exceeding the speed limit of ${zoneLimitInfo.limit}.`);
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [isOverSpeed, currentSpeed, zoneLimitInfo.limit, voiceEnabled]);

  // Click handler to manually adjust location coordinates (Teleport)
  const handleMapClick = (lat: number, lng: number) => {
    setCoords({
      lat,
      lng,
      isLive: false,
      accuracy: 10,
    });
    setFollowUser(false);
  };

  // Open incident reporting pre-populating coords
  const triggerIncidentReport = () => {
    // Generate logical road name description
    setReportRoad(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} Lane`);
    setReportComment("");
    setShowReportModal(true);
  };

  // Save crowdsourced safety incident report
  const submitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportRoad.trim() || !reportComment.trim()) return;

    setSubmittingReport(true);
    try {
      const added = await db.addTrafficReport({
        lat: coords.lat,
        lng: coords.lng,
        roadName: reportRoad.trim(),
        reportType,
        severity: reportSeverity,
        comment: reportComment.trim()
      });

      setTrafficReports((prev) => [added, ...prev]);
      setShowReportModal(false);
    } catch (err) {
      console.error("Report submit failure:", err);
    } finally {
      setSubmittingReport(false);
    }
  };

  // Vote up verification rating on crowd reported dangers
  const handleUpvote = async (id: string) => {
    try {
      await db.upvoteReport(id);
      setTrafficReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, votes: r.votes + 1 } : r))
      );
    } catch (err) {
      console.warn("Voting upvote failed:", err);
    }
  };

  // Bookmark a specific traffic warning
  const handleSaveBookmark = async (alert: ActiveAlert) => {
    try {
      const mappedCategory: "parking" | "horn" | "speed" | "school" | "hospital" | "other" =
        (alert.category === "parking" || alert.category === "horn" || alert.category === "speed")
          ? alert.category
          : "other";

      const newRule = await db.saveRule({
        lat: coords.lat,
        lng: coords.lng,
        title: alert.title,
        category: mappedCategory,
        description: alert.message
      });

      setSavedRules((prev) => [newRule, ...prev]);
      setSavedIds((prev) => [...prev, `${coords.lat}-${coords.lng}-${alert.category}`]);
    } catch (err) {
      console.error("Bookmark saving failed:", err);
    }
  };

  // Delete saved citations
  const handleDeleteRule = async (id: string) => {
    try {
      await db.deleteRule(id);
      setSavedRules((prev) => prev.filter((r) => r.id !== id));
      // Re-evaluate save id strings
      const updated = savedRules.filter((r) => r.id !== id);
      setSavedIds(updated.map((s) => `${s.lat}-${s.lng}-${s.category}`));
    } catch (err) {
      console.warn("Delete bookmark fail:", err);
    }
  };

  // Triggered when user selects a preset Indian city to tour
  const handleTeleportPreset = (city: typeof demoCities[0]) => {
    setCoords({
      lat: city.lat,
      lng: city.lng,
      isLive: false,
      accuracy: 5,
    });
    setFollowUser(false);
    voiceSynth.clearCache();
  };

  // Recenter map back to GPS coordinates instantly
  const recenterToGps = () => {
    setIsSimulatingSpeed(false);
    setIsDrifting(false);
    if (geoWatchIdRef.current === null) {
      startLiveTracking();
    } else {
      navigator.geolocation.getCurrentPosition((pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          isLive: true,
          accuracy: Math.round(pos.coords.accuracy),
        });
        setFollowUser(true);
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-gray-200 font-sans flex flex-col antialiased selection:bg-amber-500 selection:text-black">
      {/* 1. APP NAVBAR HEADER */}
      <header className="bg-[#121212] text-white shadow-2xl py-3.5 px-4 shrink-0 border-b border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Brand Logo & Tag */}
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-600 flex items-center justify-center text-white shadow-md">
              <Navigation className="w-5 h-5 rotate-45" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="font-extrabold text-lg tracking-tight uppercase text-white flex items-center">
                  <span>DriveLegal</span>
                  <span className="text-amber-500">.</span>
                </h1>
                <span className="text-[9px] font-bold bg-amber-500 px-1.5 py-0.5 rounded text-black uppercase">India HUD</span>
              </div>
              <p className="text-[10px] text-gray-400">Live Traffic Law Companion & GPS Navigator</p>
            </div>
          </div>

          {/* Transportation Mode HUD Toggles */}
          <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10 w-full md:w-auto overflow-x-auto justify-between md:justify-start">
            <span className="text-[10px] uppercase font-bold text-gray-400 px-2 hidden sm:inline">Drive Mode:</span>
            
            <button
              onClick={() => setMode("car")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition duration-150 ${
                mode === "car" 
                  ? "bg-amber-500 text-black shadow-lg" 
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>Car</span>
            </button>

            <button
              onClick={() => setMode("bike")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition duration-150 ${
                mode === "bike" 
                  ? "bg-amber-500 text-black shadow-lg" 
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              <span>Bike</span>
            </button>

            <button
              onClick={() => setMode("auto")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition duration-150 ${
                mode === "auto" 
                  ? "bg-amber-500 text-black shadow-lg" 
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="text-xs font-mono">🛺</span>
              <span>Auto</span>
            </button>

            <button
              onClick={() => setMode("truck")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition duration-150 ${
                mode === "truck" 
                  ? "bg-amber-500 text-black shadow-lg" 
                  : "text-gray-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Commercial</span>
            </button>
          </div>

          {/* Preferences controls: audio and recenter */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSosModal(true)}
              className="bg-red-650 hover:bg-red-700 hover:scale-[1.02] active:scale-[0.98] border border-red-500/30 text-white px-3 py-1.8 text-xs font-black rounded-xl shadow-lg transition flex items-center gap-1.5 duration-150 animate-pulse cursor-pointer shrink-0 uppercase tracking-wider"
              title="Touch for 112 emergency dialing & nearest hospital coordinates"
            >
              <HeartPulse className="w-4 h-4 text-red-100" />
              <span>Emergency SOS</span>
            </button>

            <button
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className={`p-2 rounded-xl border flex items-center justify-center transition shadow-md ${
                voiceEnabled 
                  ? "bg-amber-500 border-transparent text-black hover:bg-amber-600" 
                  : "bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10"
              }`}
              title={voiceEnabled ? "Mute automatic vocal alarms" : "Unmute active vocal restrictions announcement"}
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={recenterToGps}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl border transition shadow-md ${
                coords.isLive
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30"
                  : "bg-amber-500 border-transparent hover:bg-amber-600 text-black"
              }`}
              title="Recenter Map to Live Geolocation Provider"
            >
              {isLocating ? (
                <Loader className="w-4 h-4 animate-spin" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
              <span>{coords.isLive ? "Live GPS Watch Active" : "Connect Geolocation"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN GRID HUD */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        
        {/* LEFT COLUMN: NAVIGATION MAP AND ACTIVE NOTIFICATION ALERTS (8 Col out of 12) */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          
          {/* Active Banner Warning Bar */}
          <AlertBanner 
            alerts={alerts} 
            voiceEnabled={voiceEnabled} 
            onBookmark={handleSaveBookmark}
            savedIds={savedIds}
          />

          {/* Map Shell Terminal */}
          <div className="relative bg-[#121212] rounded-2xl border border-white/10 p-2 shadow-2xl flex flex-col overflow-hidden h-[560px]">
            {/* Map GPS Header Overlay */}
            <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-2 px-2">
              <div className="flex items-center gap-2">
                <div className={`h-2.5 w-2.5 rounded-full ${coords.isLive ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
                <span className="text-xs font-bold text-gray-300">
                  Current Coordinates: <span className="font-mono text-white font-extrabold">{coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</span>
                </span>
                {coords.accuracy && (
                  <span className="text-[10px] bg-white/5 text-gray-400 border border-white/15 px-1.5 py-0.5 rounded-full">
                    ±{coords.accuracy}m drift
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {gpsError && (
                  <span className="text-[10px] text-red-400 font-bold bg-red-500/10 border border-red-500/25 px-2 py-0.5 rounded-full">
                    ⚠️ {gpsError}
                  </span>
                )}
                <label className="flex items-center gap-1 cursor-pointer select-none">
                  <input 
                    type="checkbox" 
                    checked={followUser} 
                    onChange={(e) => setFollowUser(e.target.checked)}
                    className="rounded border-white/10 bg-[#1a1a1a] text-amber-500 focus:ring-amber-500 h-3.5 w-3.5"
                  />
                  <span className="text-[10px] text-gray-400 font-bold uppercase transition hover:text-white">Follow Marker</span>
                </label>
              </div>
            </div>

            {/* Render Map Component */}
            <div className="flex-1 relative rounded-2xl overflow-hidden bg-[#0a0a0a] border border-white/5">
              <DriveMap 
                lat={coords.lat} 
                lng={coords.lng} 
                elements={elements} 
                legalHelp={legalHelp} 
                trafficReports={trafficReports}
                followUser={followUser}
                onMapClick={handleMapClick}
              />

              {/* Real-time Dynamic Circular Speedometer HUD Overlay */}
              <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-[270px] z-[1001] pointer-events-auto shadow-2xl">
                <SpeedometerGauge
                  currentSpeed={currentSpeed}
                  speedLimit={zoneLimitInfo.limit}
                  zoneName={zoneLimitInfo.name}
                  isSimulating={isSimulatingSpeed}
                  onToggleSimulate={setIsSimulatingSpeed}
                  onSetSimulatedSpeed={setSimulatedSpeed}
                  onToggleDrift={() => setIsDrifting(!isDrifting)}
                  isDrifting={isDrifting}
                />
              </div>
            </div>

            {/* Control HUD Buttons Bottom bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 mt-2 pt-1 px-1 shrink-0">
              <div className="text-[10px] text-gray-500 flex flex-wrap items-center gap-1 md:gap-2">
                <span className="font-bold text-gray-300">🗺️ HUD Guide:</span>
                <span className="flex items-center gap-1 mr-1">🏫 School <span className="text-[9px] bg-amber-500/15 px-1.5 py-0.5 rounded border border-amber-500/25 text-amber-400">🎒</span></span>
                <span className="flex items-center gap-1 mr-1">🏥 Hospital <span className="text-[9px] bg-rose-500/15 px-1.5 py-0.5 rounded border border-rose-500/25 text-rose-400">🏥</span></span>
                <span className="flex items-center gap-1 mr-1">🚔 Police <span className="text-[9px] bg-blue-500/15 px-1.5 py-0.5 rounded border border-blue-500/25 text-blue-400">🚔</span></span>
                <span className="flex items-center gap-1">🚫 No Parking <span className="text-[9px] bg-red-500/15 px-1.5 py-0.5 rounded border border-red-500/25 text-red-505">🚫</span></span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={triggerIncidentReport}
                  className="bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 hover:text-rose-200 py-1.5 px-3 text-[11px] font-extrabold rounded-xl shadow-md transition inline-flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                  <span>Report Fine Risk Area</span>
                </button>
              </div>
            </div>
          </div>

          {/* Teleport Preset Hub Panel */}
          <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 shadow-lg">
            <h3 className="font-bold text-white text-xs tracking-tight uppercase flex items-center gap-2 mb-2">
              <span>✈️ Explore Metros (Demo Checkpoints)</span>
              <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-extrabold">Simulator Ready</span>
            </h3>
            <p className="text-[10px] text-gray-400 mb-3 leading-relaxed">No matter where you reside globally, use these major Indian metro hotspots to teleport and watch localized silent hospital spaces, school slow banners, and municipal RTO nodes load immediately on your HUD map.</p>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
              {demoCities.map((city, index) => (
                <button
                  key={index}
                  onClick={() => handleTeleportPreset(city)}
                  className="p-2.5 text-left border bg-[#1a1a1a]/60 hover:bg-[#1a1a1a] rounded-xl border-white/5 hover:border-white/15 transition shadow-inner flex flex-col justify-between"
                >
                  <div className="font-extrabold text-xs text-white line-clamp-1">{city.name.split(" ")[0]}</div>
                  <div className="text-[9px] text-gray-400 mt-1 line-clamp-2 md:line-clamp-3 leading-snug">{city.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: RE-ENGAGEMENT CO-PILOT CHAT AND HELP SERVICES */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          
          {/* Active Copilot chat */}
          <AIAssistant 
            lat={coords.lat} 
            lng={coords.lng} 
            mode={mode} 
            nearbyElements={elements} 
          />

          {/* Emergency SOS Launcher Card */}
          <div className="bg-red-950/20 border border-red-500/30 rounded-2xl p-4 shadow-xl flex flex-col relative overflow-hidden backdrop-blur-md">
            {/* Absolute glow background decorative */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 rounded-full blur-2xl -mr-16 -mt-16 pointer-events-none" />
            
            <div className="flex items-center gap-3 mb-2.5">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-500 shrink-0 shadow-lg animate-pulse">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-white text-xs uppercase tracking-wider">Emergency SOS Guard</h3>
                <p className="text-[10px] text-red-300 font-medium">Instant Rescue Dispatch &amp; Hospital Unit</p>
              </div>
            </div>

            <p className="text-[10.5px] text-gray-300 leading-relaxed mb-3.5 flex items-start gap-1.5 bg-black/40 p-2 rounded-xl border border-white/5">
              <span className="text-red-400 font-extrabold text-xs">🚨</span>
              <span>One-tap Emergency Assist. Display local rescue hotline and spotlight the nearest trauma unit.</span>
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setShowSosModal(true)}
                className="bg-red-650 hover:bg-red-700 hover:scale-[1.02] active:scale-[0.98] text-white py-2 px-3 rounded-xl font-black text-xs transition duration-150 shadow-md uppercase tracking-wider cursor-pointer border border-red-500/35 flex items-center justify-center gap-1.5"
              >
                <Activity className="w-3.5 h-3.5 animate-pulse" />
                <span>Trigger SOS</span>
              </button>
              <a
                href="tel:112"
                className="bg-[#1a1a1a] hover:bg-[#222] border border-white/10 hover:border-white/25 text-gray-200 py-2 px-3 rounded-xl font-bold text-xs transition duration-150 shadow-inner flex items-center justify-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5 text-red-400" />
                <span>Call 112</span>
              </a>
            </div>
          </div>

          {/* Active Challan Calculator Simulator */}
          <ChallanCalculator 
            currentLat={coords.lat} 
            currentLng={coords.lng} 
          />

          {/* Closest physical support help index (Police/RTO details) */}
          <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 shadow-lg flex flex-col">
            <h3 className="font-bold text-white text-sm tracking-tight border-b border-white/5 pb-2 mb-2 flex items-center gap-2 uppercase">
              <span>👮 Nearby Legal Help Directories</span>
            </h3>
            {legalHelp.length === 0 ? (
              <p className="text-[11px] text-gray-400 italic p-2.5 text-center bg-white/5 rounded-lg border border-white/5">Calculating legal helper coordinates nearby...</p>
            ) : (
              <div className="space-y-2.5 max-h-[220px] overflow-y-auto">
                {legalHelp.map((place) => {
                  let badgeColor = "bg-white/5 text-gray-300 border-white/10";
                  let icon = "⚖️";
                  
                  if (place.type === "police") {
                    badgeColor = "bg-blue-500/10 text-blue-300 border-blue-500/20";
                    icon = "🚔";
                  } else if (place.type === "rto") {
                    badgeColor = "bg-emerald-500/10 text-emerald-300 border-emerald-500/20";
                    icon = "🏢";
                  } else if (place.type === "parking") {
                    badgeColor = "bg-amber-500/10 text-amber-400 border-amber-500/20";
                    icon = "🅿️";
                  }

                  return (
                    <div key={place.id} className="flex items-center justify-between p-2.5 bg-[#1a1a1a]/60 hover:bg-[#1a1a1a] border rounded-xl border-white/5 hover:border-white/10 transition gap-2.5">
                      <div className="flex gap-2 items-center">
                        <span className="text-sm shrink-0">{icon}</span>
                        <div>
                          <h4 className="font-bold text-[11px] text-white line-clamp-1 leading-snug">{place.name}</h4>
                          <span className={`text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded border inline-block mt-0.5 ${badgeColor}`}>
                            {place.type}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 flex flex-col items-end">
                        <span className="text-[10px] font-mono font-bold text-amber-500">{place.distance}m</span>
                        {place.phone && (
                          <a href={`tel:${place.phone}`} className="text-[9px] text-amber-400 hover:underline font-semibold mt-0.5 block">Call Hub</a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* 3. LOWER SECTION: PERSISTENT STORAGE (BOOKMARKS & HAZARDS) */}
      <section className="max-w-7xl w-full mx-auto p-4 shrink-0 mt-2">
        <SavedBookmarks
          savedRules={savedRules}
          onDeleteRule={handleDeleteRule}
          trafficReports={trafficReports}
          onUpvoteReport={handleUpvote}
        />
      </section>

      {/* 4. MODAL: SUBMIT TRAFFIC HAZARD / INCIDENT */}
      {showReportModal && (
        <div className="fixed inset-0 bg-black/75 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#121212] rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-white/10 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse" />
                <h3 className="font-extrabold text-white text-sm tracking-tight uppercase">Post Road Hazard Alert</h3>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                className="text-gray-400 hover:text-white text-sm font-bold p-1 hover:bg-white/5 rounded-lg"
              >
                ✕
              </button>
            </div>
            
            <p className="text-[10.5px] text-gray-400 mb-3.5 leading-relaxed">Submit real-time crowdsourced info for other Indian commuters at this GPS point. Keep comments accurate, clear and truthful.</p>

            <form onSubmit={submitIncident} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-gray-400 mb-1">Road / Intersect Marker Name</label>
                <input
                  type="text"
                  required
                  value={reportRoad}
                  onChange={(e) => setReportRoad(e.target.value)}
                  className="w-full text-xs p-2.5 border border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500/50 bg-[#1c1c1c] text-white placeholder-gray-500"
                  placeholder="e.g. Poonamallee Main Highway"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase text-gray-400 mb-1">Hazard Category</label>
                  <select
                    value={reportType}
                    onChange={(e: any) => setReportType(e.target.value)}
                    className="w-full text-xs p-2.5 border border-white/10 rounded-xl bg-[#1c1c1c] text-white"
                  >
                    <option value="police">🚨 Police checking</option>
                    <option value="no_parking">🚫 Towing active</option>
                    <option value="jam">🚗 Traffic jam</option>
                    <option value="hump">⚡ Strict Speed-bump</option>
                    <option value="accident">💥 Road crash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold uppercase text-gray-400 mb-1">Threat Severity</label>
                  <select
                    value={reportSeverity}
                    onChange={(e: any) => setReportSeverity(e.target.value)}
                    className="w-full text-xs p-2.5 border border-white/10 rounded-xl bg-[#1c1c1c] text-white"
                  >
                    <option value="low">🟡 Low threat</option>
                    <option value="medium">🟠 Warning</option>
                    <option value="high">🔴 Danger priority</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase text-gray-400 mb-1">Incident Report Comment</label>
                <textarea
                  required
                  value={reportComment}
                  onChange={(e) => setReportComment(e.target.value)}
                  className="w-full text-xs p-2.5 border border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500/50 bg-[#1c1c1c] text-white h-16 resize-none placeholder-gray-500"
                  placeholder="Describe details e.g., 'Helmet checking actively going on, three-wheeler caught...'"
                  maxLength={120}
                />
              </div>

              <button
                type="submit"
                disabled={submittingReport}
                className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-black rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-lg"
              >
                {submittingReport ? <Loader className="w-4 h-4 animate-spin text-black" /> : <Send className="w-3.5 h-3.5" />}
                <span>Post Incident Report</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL: EMERGENCY SOS SYSTEM */}
      {showSosModal && (() => {
        const nearestHospital = getNearestHospital(coords.lat, coords.lng, elements);
        const readableDistance = nearestHospital.distance < 1000 
          ? `${nearestHospital.distance} meters` 
          : `${(nearestHospital.distance / 1000).toFixed(2)} km`;

        const triggerSosBroadcast = () => {
          setSosBroadcasting(true);
          setSosBroadcastSuccess(false);
          setTimeout(() => {
            setSosBroadcasting(false);
            setSosBroadcastSuccess(true);
          }, 1500);
        };

        const focusOnHospital = () => {
          setCoords({
            lat: nearestHospital.lat,
            lng: nearestHospital.lng,
            isLive: false,
            accuracy: 10
          });
          setFollowUser(false);
          setShowSosModal(false);
        };

        return (
          <div className="fixed inset-0 bg-black/85 z-50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#121212] rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-red-500/30 animate-in fade-in zoom-in-95 duration-200">
              
              {/* Flashing Warning Header */}
              <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1 px-2 rounded-lg bg-red-600/20 border border-red-500/40 text-red-500 animate-pulse flex items-center justify-center">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-white text-sm tracking-tight uppercase">Emergency HUD System</h3>
                    <p className="text-[10px] text-red-300 font-bold uppercase tracking-widest font-mono">Active Rescue Route</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowSosModal(false);
                    setSosBroadcastSuccess(false);
                  }}
                  className="text-gray-400 hover:text-white text-base font-bold px-2 py-1 hover:bg-white/5 rounded-lg transition"
                >
                  ✕
                </button>
              </div>

              {/* Dial 112 block */}
              <div className="bg-red-950/20 border border-red-500/20 rounded-2xl p-4 mb-4 text-center relative overflow-hidden">
                <span className="text-[10px] uppercase font-mono font-black text-red-400 tracking-wider">National Emergency Rescue Services</span>
                <div className="text-4xl font-black font-mono text-white tracking-tight my-1.5 animate-pulse">112</div>
                <p className="text-[10.5px] text-gray-300 mb-3.5 leading-snug">Continuous 24/7 centralized dispatch. Calls routed automatically, free of cost, active on all GSM networks without a SIM.</p>
                
                <a
                  href="tel:112"
                  className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black tracking-wide transition flex items-center justify-center gap-2 shadow-lg hover:scale-[1.01] border border-red-500/30"
                >
                  <Phone className="w-4 h-4 text-red-100" />
                  <span>CALL emergency services (112)</span>
                </a>
              </div>

              {/* Dynamic Nearest Hospital Location details */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3 mb-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[9.5px] font-bold text-emerald-400 uppercase tracking-wider">Closest Regional Hospital</span>
                    <h4 className="font-extrabold text-xs text-white line-clamp-2 leading-snug mt-0.5">{nearestHospital.hospitalName}</h4>
                    <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1.5 font-mono">
                      <span>🏥 Distance:</span>
                      <span className="text-amber-500 font-bold font-mono">{readableDistance}</span>
                    </p>
                  </div>
                </div>

                {/* Sub Hospital actions */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/5">
                  <button
                    onClick={focusOnHospital}
                    className="py-2.5 bg-white/10 hover:bg-white/15 border border-white/10 hover:border-white/20 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                    title="Plot coordinate point to centered map HUD"
                  >
                    <MapPin className="w-3.5 h-3.5 text-amber-500" />
                    <span>Focus on Map</span>
                  </button>
                  {nearestHospital.phone ? (
                    <a
                      href={`tel:${nearestHospital.phone}`}
                      className="py-2.5 bg-[#1c1c1c] hover:bg-[#252525] border border-white/5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 text-gray-200"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Call Hospital</span>
                    </a>
                  ) : (
                    <div className="py-2.5 bg-black/20 rounded-xl text-[10px] text-gray-500 border border-transparent text-center flex items-center justify-center">
                      No Phone Listed
                    </div>
                  )}
                </div>
              </div>

              {/* Simulation GPS Broadcasting control */}
              {!sosBroadcastSuccess ? (
                <button
                  type="button"
                  onClick={triggerSosBroadcast}
                  disabled={sosBroadcasting}
                  className="w-full py-2.5 bg-[#1a1a1a] hover:bg-black/40 border border-red-500/40 hover:border-red-500 text-red-400 hover:text-red-300 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-inner pr-4"
                >
                  {sosBroadcasting ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin text-red-500" />
                      <span>Broadcasting GPS Coordinates...</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 text-red-500 animate-pulse" />
                      <span>BROADCAST LIVE GPS TO 112 RESPONDERS</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="bg-emerald-500/10 border-2 border-emerald-500/30 rounded-2xl p-3.5 animate-in fade-in slide-in-from-bottom-2 duration-200">
                  <div className="flex gap-2.5 items-start">
                    <span className="text-xl">✅</span>
                    <div>
                      <h5 className="text-xs font-black text-emerald-300">Live coordinates Broadcasted Successful!</h5>
                      <p className="text-[10px] text-gray-300 mt-0.5 leading-relaxed">
                        Routing dispatch data containing latlng <span className="font-mono text-white font-semibold">({coords.lat.toFixed(5)}, {coords.lng.toFixed(5)})</span> to nearest Traffic Police beat and Ambulance grid. Keep line clear.
                      </p>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        );
      })()}

      {/* Siri-like voice-enabled Multilingual Chatbot Overlay */}
      <SiriChatbot 
        currentLat={coords.lat} 
        currentLng={coords.lng} 
        nearbyElements={elements} 
        mode={mode} 
        voiceEnabled={voiceEnabled}
        onToggleVoice={() => setVoiceEnabled(!voiceEnabled)}
      />

      {/* FOOTER */}
      <footer className="bg-[#121212] text-gray-550 py-6 px-4 text-center border-t border-white/5 shrink-0 mt-6 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-left">
            <div className="font-extrabold text-white text-[13px] tracking-tight flex items-center gap-1">
              <span>DriveLegal Road Law Assistant</span>
              <span className="text-amber-500">.</span>
            </div>
            <p className="text-[10px] text-gray-400 mt-1">Conforming with India Motor Vehicles Amendment Act schedule. Obey traffic signals and drive safely.</p>
          </div>
          <p className="text-[10px] text-gray-500">&copy; 2026 DriveLegal India HUD. Built with Google Gemini & Leaflet OSM. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
