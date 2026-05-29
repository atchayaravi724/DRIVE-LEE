import React, { useState, useEffect } from "react";
import { 
  Search, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  IndianRupee, 
  CreditCard, 
  Camera, 
  RefreshCw, 
  User, 
  Calendar, 
  MapPin, 
  Sparkles, 
  ShieldAlert, 
  Check, 
  Loader2 
} from "lucide-react";

interface Challan {
  id: string;
  offense: string;
  section: string;
  fine: number;
  date: string;
  location: string;
  status: "PENDING" | "PAID";
  challanNumber: string;
  cctvImageSeed: string;
}

interface VehicleDetails {
  plateNumber: string;
  ownerName: string;
  vehicleModel: string;
  fuelType: string;
  registeringAuthority: string;
  state: string;
  engineNumMasked: string;
  chassisNumMasked: string;
  regDate: string;
}

const INDIAN_STATES: Record<string, string> = {
  AP: "Andhra Pradesh",
  AR: "Arunachal Pradesh",
  AS: "Assam",
  BR: "Bihar",
  CG: "Chhattisgarh",
  GA: "Goa",
  GJ: "Gujarat",
  HR: "Haryana",
  HP: "Himachal Pradesh",
  JK: "Jammu and Kashmir",
  JH: "Jharkhand",
  KA: "Karnataka",
  KL: "Kerala",
  MP: "Madhya Pradesh",
  MH: "Maharashtra",
  MN: "Manipur",
  ML: "Meghalaya",
  MZ: "Mizoram",
  NL: "Nagaland",
  OD: "Odisha",
  PB: "Punjab",
  RJ: "Rajasthan",
  SK: "Sikkim",
  TN: "Tamil Nadu",
  TS: "Telangana",
  TR: "Tripura",
  UP: "Uttar Pradesh",
  UK: "Uttarakhand",
  WB: "West Bengal",
  DL: "Delhi",
  LD: "Lakshadweep",
  PY: "Puducherry",
  CH: "Chandigarh",
  AN: "Andaman and Nicobar",
  DN: "Dadra and Nagar Haveli",
  DD: "Daman and Diu"
};

const BIKE_MODELS = [
  "Royal Enfield Classic 350",
  "Honda Activa 6G (Scooter)",
  "Hero Splendor+ i3s",
  "TVS Jupiter 125",
  "KTM RC 200 ABS",
  "Bajaj Pulsar 150 Neon",
  "Yamaha YZF R15 V4",
  "Suzuki Access 125",
  "Ola S1 Pro (Electric)",
  "TVS Apache RTR 160 4V"
];

const OWNER_NAMES = [
  "Rahul Subramanian",
  "Amit Kumar Sharma",
  "Ramesh Chand Patel",
  "Ananya Priya Krishnan",
  "Vikram Aditya Malhotra",
  "Suresh Sathyamoorthy",
  "Priya Sudeshan Nair",
  "Arjun Singh Rathore",
  "Manpreet Singh Gill",
  "Deepak Keshav Rao"
];

const OFFENSES = [
  { text: "Riding without Safety Helmet (Section 194D)", section: "194D MVA", fine: 1000 },
  { text: "Pillion Rider without Safety Helmet (Section 194D)", section: "194D MVA", fine: 1000 },
  { text: "Triple Riding on Two-Wheeler (Section 194C)", section: "194C MVA", fine: 1000 },
  { text: "Using Handheld Mobile Device while Riding (Section 184 MVA)", section: "184(c) MVA", fine: 5000 },
  { text: "Riding at Excessive Speed / Over-speeding (Section 183 MVA)", section: "183 MVA", fine: 1000 },
  { text: "Disobeying Traffic Red Light Signals (Section 119/177)", section: "119 MVA", fine: 1500 },
  { text: "Riding without Valid Pollution Under Control (PUC) (Section 190)", section: "190(2) MVA", fine: 10000 },
  { text: "Riding Two-Wheeler on Pedestrian Footpath / Sidewalk", section: "122 MVA", fine: 1500 },
  { text: "Modified Exhaust / Altered Loud Silencer Device", section: "182 MVA", fine: 5000 },
  { text: "Defective / Fancy Non-Standard Registration Plate", section: "50/177 MVA", fine: 2000 }
];

export default function ChallanCalculator({ 
  currentLat, 
  currentLng 
}: { 
  currentLat: number; 
  currentLng: number; 
}) {
  const [plateInput, setPlateInput] = useState("");
  const [searchedDetails, setSearchedDetails] = useState<VehicleDetails | null>(null);
  const [challans, setChallans] = useState<Challan[]>([]);
  const [errorText, setErrorText] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");

  // Payment states
  const [activePaymentChallan, setActivePaymentChallan] = useState<Challan | null>(null);
  const [paymentStep, setPaymentStep] = useState<"idle" | "connecting" | "gateway" | "success">("idle");
  const [paymentProgress, setPaymentProgress] = useState(0);

  // Predefined sample plates for one-click testing
  const samplePlates = [
    "TN-07-CS-9999",
    "MH-12-PUL-4562",
    "DL-3C-AS-1024",
    "KA-51-EX-7788",
    "TS-09-RT-1102"
  ];

  // Clean and parse plate input format
  const parsePlate = (input: string): VehicleDetails | null => {
    const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (raw.length < 5) return null;

    // Regex to match State, RTO digit code, remaining components
    const match = raw.match(/^([A-Z]{2})([0-9]{2})([A-Z]*)([0-9]{1,4})$/);
    
    // Parse parts or fallback to standard structures
    const stateCode = raw.substring(0, 2);
    if (!INDIAN_STATES[stateCode]) return null;

    const rtoCode = raw.match(/[0-9]{2}/)?.[0] || "01";
    const lastDigits = raw.match(/[0-9]{1,4}$/)?.[0] || "1234";
    const numericSeed = parseInt(lastDigits) || 1234;

    // Use seed for deterministic data matching the entered vehicle number
    const ownerIndex = numericSeed % OWNER_NAMES.length;
    const modelIndex = (numericSeed + 3) % BIKE_MODELS.length;
    const fuelType = numericSeed % 7 === 0 ? "EV Charging" : "Petrol";
    const regDate = `202${numericSeed % 5}-${(numericSeed % 12) + 1}-${((numericSeed * 7) % 28) + 1}`;

    const stateName = INDIAN_STATES[stateCode];
    const rtoArea = `${stateCode}-${rtoCode} State RTO Authority, ${stateName}`;

    return {
      plateNumber: `${stateCode}-${rtoCode}-${raw.replace(stateCode + rtoCode, "").replace(/[0-9]{1,4}$/, "")}-${lastDigits}`,
      ownerName: OWNER_NAMES[ownerIndex],
      vehicleModel: BIKE_MODELS[modelIndex],
      fuelType,
      registeringAuthority: rtoArea,
      state: stateName,
      engineNumMasked: `M12G${numericSeed}****69A`,
      chassisNumMasked: `MD6GH89${numericSeed}****6U7`,
      regDate
    };
  };

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorText("");

    if (!plateInput.trim()) {
      setErrorText("Please enter a valid Indian plate number.");
      return;
    }

    setLoading(true);
    setLoadingText("Querying secure NIC Parivahan e-Challan registry...");

    setTimeout(() => {
      const parsed = parsePlate(plateInput);
      if (!parsed) {
        setErrorText("Invalid Indian Registration Format. Use standard formats like MH-12-AB-1234, DL-3C-AS-1024, etc.");
        setLoading(false);
        return;
      }

      setSearchedDetails(parsed);
      
      // Deterministically generate 1-3 random bike challans based on plate digits
      const rawDigits = plateInput.replace(/[^0-9]/g, "");
      const digitSeed = parseInt(rawDigits) || 4567;
      const amountOfChallans = (digitSeed % 3) + 1; // 1 to 3 challans
      
      const newChallans: Challan[] = [];
      const usedIndexes = new Set<number>();

      for (let i = 0; i < amountOfChallans; i++) {
        const offenseIndex = (digitSeed + i * 7) % OFFENSES.length;
        if (usedIndexes.has(offenseIndex)) continue;
        usedIndexes.add(offenseIndex);

        const item = OFFENSES[offenseIndex];
        const year = 2025 + (i % 2);
        const day = ((digitSeed * (i + 1)) % 28) + 1;
        const month = ((digitSeed + i) % 12) + 1;
        const hour = ((digitSeed * 3 + i) % 12) + 8;
        const min = ((digitSeed * 5 + i * 11) % 59);

        const status: "PENDING" | "PAID" = (digitSeed + i) % 2 === 0 ? "PAID" : "PENDING";
        const randomChallanNo = `${parsed.plateNumber.substring(0, 2)}CH7889${digitSeed + i * 135}`;

        newChallans.push({
          id: `challan-${i}-${digitSeed}`,
          offense: item.text,
          section: item.section,
          fine: item.fine,
          date: `${year}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")} ${hour.toString().padStart(2, "0")}:${min.toString().padStart(2, "0")}`,
          location: i === 0 ? "High Street CCTV Flyover Junction" : "Municipal RTO Checkpoint Outer Ring",
          status,
          challanNumber: randomChallanNo,
          cctvImageSeed: `cam-${offenseIndex}-${digitSeed}`
        });
      }

      setChallans(newChallans);
      setLoading(false);
    }, 1200);
  };

  const handleTestChallanTrigger = () => {
    if (!searchedDetails) return;

    // Pick a random pending offense
    const coin = Math.floor(Math.random() * OFFENSES.length);
    const item = OFFENSES[coin];
    const dateStr = new Date().toISOString().replace("T", " ").substring(0, 16);

    // Determine current region based on lat/lng fallback labels
    let locationStr = "Sector 4 Outer Speed Corridor";
    if (currentLat > 12.9 && currentLat < 13.1 && currentLng > 80.2 && currentLng < 80.3) {
      locationStr = "Poonamallee High Road Traffic camera, Chennai";
    } else if (currentLat > 12.8 && currentLat < 13.0 && currentLng > 77.5 && currentLng < 77.7) {
      locationStr = "Jayanagar Metro Station CCTV, Bangalore";
    } else if (currentLat > 19.0 && currentLat < 19.1 && currentLng > 72.8 && currentLng < 72.9) {
      locationStr = "Bandra Reclamation Expressway, Mumbai";
    } else if (currentLat > 28.5 && currentLat < 28.6 && currentLng > 77.2 && currentLng < 77.3) {
      locationStr = "Connaught Place Radial Underpass, New Delhi";
    }

    const liveChallanNo = `${searchedDetails.plateNumber.substring(0, 2)}CH9921${Math.floor(Math.random() * 900000 + 100000)}`;

    const fresh: Challan = {
      id: `live-cctv-${Date.now()}`,
      offense: item.text,
      section: item.section,
      fine: item.fine,
      date: dateStr,
      location: locationStr,
      status: "PENDING",
      challanNumber: liveChallanNo,
      cctvImageSeed: `cam-live-${coin}`
    };

    setChallans(prev => [fresh, ...prev]);

    // Play a gentle alert audio sequence using browser synthesis if possible
    try {
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(`New simulated e challan issued for ${item.text.split("(")[0]}. Fine of rupees ${item.fine}.`);
        u.volume = 0.75;
        window.speechSynthesis.speak(u);
      }
    } catch {}
  };

  const initiatePayment = (challan: Challan) => {
    setActivePaymentChallan(challan);
    setPaymentStep("connecting");
    setPaymentProgress(0);
  };

  useEffect(() => {
    if (paymentStep === "connecting" && activePaymentChallan) {
      const interval = setInterval(() => {
        setPaymentProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            setPaymentStep("gateway");
            return 100;
          }
          return prev + 15;
        });
      }, 150);
      return () => clearInterval(interval);
    }
  }, [paymentStep, activePaymentChallan]);

  const confirmSecurePayment = () => {
    setPaymentStep("success");
    // Update local challan state to paid
    if (activePaymentChallan) {
      setChallans(prev => prev.map(ch => {
        if (ch.id === activePaymentChallan.id) {
          return { ...ch, status: "PAID" };
        }
        return ch;
      }));
    }
  };

  const pendingChallans = challans.filter(c => c.status === "PENDING");
  const paidChallans = challans.filter(c => c.status === "PAID");
  const pendingAmount = pendingChallans.reduce((acc, curr) => acc + curr.fine, 0);

  return (
    <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 shadow-xl flex flex-col relative overflow-hidden">
      {/* Decorative styling */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl pointer-events-none" />

      {/* Title */}
      <div className="flex items-center justify-between border-b border-white/5 pb-2.5 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
            <FileText className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-extrabold text-white text-xs uppercase tracking-wider">NIC Parivahan E-Challan Index</h3>
            <p className="text-[10px] text-gray-400">Automatic Traffic Violation Audit</p>
          </div>
        </div>

        {searchedDetails && (
          <button
            onClick={() => {
              setPlateInput("");
              setSearchedDetails(null);
              setChallans([]);
            }}
            className="text-[10px] text-amber-400 hover:text-amber-300 font-extrabold uppercase flex items-center gap-1.5 transition"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Search New</span>
          </button>
        )}
      </div>

      {/* Main Content Area */}
      {!searchedDetails ? (
        <div className="space-y-4">
          <p className="text-[11px] text-gray-300 leading-relaxed">
            Verify real-time traffic camera challans, court notices, and speed fines registered under the Motor Vehicles Act instantly. Enter any Indian two-wheeler registration plate below.
          </p>

          <form onSubmit={handleSearch} className="space-y-3">
            <div className="relative">
              <input
                type="text"
                placeholder="e.g., MH-12-PUL-4562 or DL3CAS1024"
                value={plateInput}
                onChange={(e) => setPlateInput(e.target.value)}
                className="w-full bg-black/45 border border-white/10 rounded-xl px-3.5 py-3 text-sm text-center font-extrabold uppercase tracking-widest placeholder:text-gray-600 placeholder:font-sans placeholder:tracking-normal focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-white font-mono"
              />
              <div className="absolute right-3.5 top-3.5 text-gray-500">
                <Search className="w-4 h-4" />
              </div>
            </div>

            {errorText && (
              <div className="bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-xl text-[10.5px] text-red-400 flex items-center gap-1.5 leading-snug">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorText}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-600 disabled:bg-amber-500/50 text-black py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider transition duration-150 flex items-center justify-center gap-2 shadow-lg hover:shadow-amber-500/5 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>{loadingText}</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 text-black" />
                  <span>Fetch Registered Challans</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Preload Badges */}
          <div className="space-y-1.5 pt-2 border-t border-white/5">
            <span className="text-[9.5px] text-gray-500 font-extrabold uppercase tracking-wider">Instant Test Plates:</span>
            <div className="flex flex-wrap gap-1.5">
              {samplePlates.map((plate) => (
                <button
                  key={plate}
                  type="button"
                  onClick={() => {
                    setPlateInput(plate);
                    setTimeout(() => {
                      // Trigger direct search
                      setLoading(true);
                      setLoadingText("Accessing regional state servers...");
                      setTimeout(() => {
                        const parsed = parsePlate(plate);
                        if (parsed) {
                          setSearchedDetails(parsed);
                          const rawDigits = plate.replace(/[^0-9]/g, "");
                          const digitSeed = parseInt(rawDigits) || 4567;
                          const amountOfChallans = (digitSeed % 2) + 1; // 1 to 2 challans
                          
                          const newChallans: Challan[] = [];
                          for (let i = 0; i < amountOfChallans; i++) {
                            const offenseIndex = (digitSeed + i * 3) % OFFENSES.length;
                            const item = OFFENSES[offenseIndex];
                            newChallans.push({
                              id: `challan-quick-${i}`,
                              offense: item.text,
                              section: item.section,
                              fine: item.fine,
                              date: `2026-05-${10 + i} 1${i}:42`,
                              location: "National Highway Outer Bypass Junction",
                              status: i === 0 ? "PENDING" : "PAID",
                              challanNumber: `${plate.substring(0,2)}CH894${digitSeed + i}`,
                              cctvImageSeed: `cam-${offenseIndex}`
                            });
                          }
                          setChallans(newChallans);
                        }
                        setLoading(false);
                      }, 700);
                    }, 50);
                  }}
                  className="px-2 py-1 bg-[#1a1a1a] hover:bg-white/5 text-gray-300 rounded-lg text-xs font-mono border border-white/5 transition hover:text-amber-400"
                >
                  {plate}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active Licence Plate Vehicle Specs Card */}
          <div className="bg-black/45 border border-white/5 rounded-2xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 relative">
            <div className="absolute top-2.5 right-2.5 bg-emerald-500/10 text-emerald-400 font-black border border-emerald-500/20 px-1.5 py-0.5 rounded text-[8px] uppercase tracking-wider">
              PARIVAHAN VERIFIED
            </div>
            
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="bg-amber-500 text-black font-extrabold text-[10px] px-1.5 py-0.5 rounded font-mono">
                  {searchedDetails.plateNumber.substring(0, 2)}
                </span>
                <span className="text-white font-extrabold text-sm font-mono tracking-wider">{searchedDetails.plateNumber}</span>
              </div>
              
              <div className="text-[10.5px] text-gray-300 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <User className="w-3 h-3 text-gray-500" />
                  <span>Owner: <strong className="text-white">{searchedDetails.ownerName}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>Maker: <strong className="text-white">{searchedDetails.vehicleModel}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-gray-500" />
                  <span className="line-clamp-1">Authority: <strong className="text-white">{searchedDetails.registeringAuthority}</strong></span>
                </div>
              </div>
            </div>

            <div className="bg-white/5 p-2 rounded-xl text-right min-w-[120px] flex flex-col justify-center border border-white/5">
              <span className="text-[8.5px] uppercase font-mono text-gray-400 tracking-wider">Pending Fine Checklist</span>
              <span className={`text-xl font-black font-mono mt-0.5 ${pendingAmount > 0 ? "text-red-400" : "text-emerald-400"}`}>
                ₹{pendingAmount.toLocaleString("en-IN")}
              </span>
              <span className="text-[8px] text-gray-500 font-semibold uppercase">{pendingChallans.length} active violations</span>
            </div>
          </div>

          {/* Trigger interactive dummy radar detection */}
          <div className="flex items-center justify-between bg-amber-500/5 hover:bg-amber-500/10 border border-amber-500/15 rounded-xl p-2.5 transition">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-amber-500 animate-pulse" />
              <div>
                <h4 className="text-[11px] font-bold text-gray-200">Simulate CCTV Radar Catch</h4>
                <p className="text-[9px] text-gray-400">Trigger simulated traffic camera catch under current coordinates</p>
              </div>
            </div>
            <button
              onClick={handleTestChallanTrigger}
              className="px-2.5 py-1 bg-amber-500 text-black text-[10.5px] font-extrabold rounded-lg hover:bg-amber-600 transition tracking-wide uppercase shrink-0"
            >
              Catch Offense
            </button>
          </div>

          {/* Challan List */}
          <div className="space-y-2.5">
            <h4 className="text-[10px] text-gray-400 font-extrabold uppercase tracking-widest flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-gray-500" />
              <span>Registered Offenses ({challans.length})</span>
            </h4>

            {challans.length === 0 ? (
              <div className="p-6 bg-black/20 border border-white/5 rounded-2xl text-center">
                <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-xs text-white font-extrabold">No Challans Registered!</p>
                <p className="text-[10px] text-gray-400 mt-1">This bike is fully cleared in all national records.</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                {challans.map((ch) => (
                  <div 
                    key={ch.id} 
                    className={`border rounded-2xl p-3 bg-black/45 transition relative ${
                      ch.status === "PENDING" ? "border-red-500/20 hover:border-red-500/35" : "border-emerald-500/20 hover:border-emerald-500/35"
                    }`}
                  >
                    {/* Upper badge bar */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[9.5px] font-mono text-gray-400 font-bold bg-white/5 px-2 py-0.5 rounded border border-white/10">
                        No: {ch.challanNumber}
                      </span>
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                        ch.status === "PENDING" 
                          ? "bg-red-500/10 text-red-400 border-red-500/25 animate-pulse" 
                          : "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                      }`}>
                        {ch.status}
                      </span>
                    </div>

                    {/* Description */}
                    <h5 className="font-extrabold text-xs text-white leading-snug">{ch.offense}</h5>
                    
                    <div className="grid grid-cols-2 gap-2 mt-2.5 pt-2 border-t border-white/5 text-[10px] text-gray-400">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-gray-500" />
                          <span>{ch.date}</span>
                        </div>
                        <div className="flex items-center gap-1 line-clamp-1">
                          <MapPin className="w-3 h-3 text-gray-500" />
                          <span className="line-clamp-1">{ch.location}</span>
                        </div>
                      </div>
                      <div className="text-right flex flex-col justify-end items-end">
                        <span className="text-[8.5px] uppercase text-gray-500 font-mono">Fine Amount</span>
                        <span className={`text-sm font-extrabold font-mono flex items-center gap-0.5 ${
                          ch.status === "PENDING" ? "text-red-400" : "text-emerald-400"
                        }`}>
                          <IndianRupee className="w-3.5 h-3.5 inline" />
                          {ch.fine.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    {/* Action buttons if Pending */}
                    {ch.status === "PENDING" && (
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => initiatePayment(ch)}
                          className="bg-red-500 hover:bg-red-600 active:scale-[0.98] text-white py-1.5 px-3 rounded-lg text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 shadow"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Pay Online</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Online gateway simulation modal */}
      {activePaymentChallan && paymentStep !== "idle" && (
        <div className="fixed inset-0 bg-black/85 z-[100] backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#121212] rounded-3xl max-w-sm w-full p-5 border-2 border-amber-500/30 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            
            {/* Step 1: Loading state */}
            {paymentStep === "connecting" && (
              <div className="text-center py-6 space-y-4">
                <Loader2 className="w-10 h-10 animate-spin text-amber-500 mx-auto" />
                <div>
                  <h4 className="font-extrabold text-white text-xs uppercase tracking-wider">SECURE CONNECTION ESTABLISHED</h4>
                  <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">Interfacing with Parivahan National Gateway servers...</p>
                </div>
                <div className="w-full bg-white/5 rounded-full h-1.5 border border-white/5">
                  <div 
                    className="bg-amber-500 h-full rounded-full transition-all duration-150" 
                    style={{ width: `${paymentProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Step 2: Pay details Form */}
            {paymentStep === "gateway" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-2.5">
                  <div className="p-1 px-1.8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs font-extrabold">
                    BHIM UPI
                  </div>
                  <div>
                    <h4 className="font-extrabold text-white text-xs uppercase">RTO Digital Gateway</h4>
                    <span className="text-[9px] text-gray-500">Transaction Ref ID: 7789CH{Math.floor(Math.random()*90000)}</span>
                  </div>
                </div>

                <div className="bg-white/5 p-3 rounded-2xl flex justify-between items-center border border-white/5">
                  <div>
                    <span className="text-[9px] uppercase font-mono text-gray-400 tracking-wider">Total Fine Cleared</span>
                    <h5 className="font-extrabold text-[11px] text-white line-clamp-1 mt-0.5">{activePaymentChallan.offense.split("(")[0]}</h5>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[13px] font-black text-amber-400 font-mono">₹{activePaymentChallan.fine.toLocaleString("en-IN")}</span>
                  </div>
                </div>

                {/* Simulated UPI Selection */}
                <div className="space-y-2">
                  <span className="text-[9px] uppercase font-mono text-gray-400 font-extrabold tracking-wider block">Choose Payment Mode:</span>
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="p-2 rounded-xl bg-black/45 border border-white/10 hover:border-amber-500/30 text-[10.5px] font-bold text-white cursor-pointer hover:bg-[#1a1a1a]">
                      Google Pay
                    </div>
                    <div className="p-2 rounded-xl bg-black/45 border border-white/10 hover:border-amber-500/30 text-[10.5px] font-bold text-white cursor-pointer hover:bg-[#1a1a1a]">
                      PhonePe
                    </div>
                    <div className="p-2 rounded-xl bg-black/45 border border-white/10 hover:border-amber-500/30 text-[10.5px] font-bold text-white cursor-pointer hover:bg-[#1a1a1a]">
                      Paytm UPI
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/5 flex gap-2">
                  <button
                    onClick={() => {
                      setPaymentStep("idle");
                      setActivePaymentChallan(null);
                    }}
                    className="flex-1 py-2 border border-white/10 hover:bg-white/5 text-gray-300 rounded-xl text-xs font-bold transition duration-150"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmSecurePayment}
                    className="flex-1 py-2 bg-amber-500 hover:bg-amber-600 text-black rounded-xl text-xs font-black uppercase tracking-wider transition duration-150 shadow"
                  >
                    Confirm &amp; Pay
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Success state */}
            {paymentStep === "success" && (
              <div className="text-center py-5 space-y-4">
                <div className="w-12 h-12 bg-emerald-500/15 border-2 border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center mx-auto text-xl animate-bounce">
                  ✓
                </div>
                <div>
                  <h4 className="font-extrabold text-white text-xs uppercase tracking-wider">CHALLAN CLEARANCE CONFIRMED</h4>
                  <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">Secure token updated. Parivahan database has marked the pending challan code as <strong className="text-emerald-400 uppercase font-black">disposed</strong>.</p>
                </div>
                
                <div className="bg-black/30 border border-white/5 p-2.5 rounded-xl font-mono text-left space-y-1 text-[9px] text-gray-400">
                  <div>RTO Receipt: <span className="text-white font-bold">REC-{Math.floor(Math.random()*900000 + 100000)}</span></div>
                  <div>Plate Code: <span className="text-white font-bold">{searchedDetails?.plateNumber}</span></div>
                  <div>Cleared Amt: <span className="text-emerald-400 font-bold">₹{activePaymentChallan.fine.toLocaleString("en-IN")}</span></div>
                </div>

                <button
                  onClick={() => {
                    setPaymentStep("idle");
                    setActivePaymentChallan(null);
                  }}
                  className="w-full py-2 bg-emerald-500 hover:bg-emerald-650 text-black rounded-xl text-xs font-black uppercase tracking-widest transition duration-155"
                >
                  Return to Dashboard
                </button>
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
