import React from "react";
import { Gauge, Zap, Navigation, Play, Square, AlertTriangle, AlertCircle } from "lucide-react";
import SpeedHistoryChart from "./SpeedHistoryChart";

interface SpeedometerProps {
  currentSpeed: number; // in km/h
  speedLimit: number; // in km/h
  zoneName: string;
  isSimulating: boolean;
  onToggleSimulate: (val: boolean) => void;
  onSetSimulatedSpeed: (val: number) => void;
  onToggleDrift: () => void;
  isDrifting: boolean;
}

export default function SpeedometerGauge({
  currentSpeed,
  speedLimit,
  zoneName,
  isSimulating,
  onToggleSimulate,
  onSetSimulatedSpeed,
  onToggleDrift,
  isDrifting,
}: SpeedometerProps) {
  // SVG circular properties
  const radius = 35;
  const circumference = 2 * Math.PI * radius;
  
  // Cap speed visual fill at max 120 km/h
  const maxVisualSpeed = 120;
  const percentage = Math.min(Math.max(currentSpeed / maxVisualSpeed, 0), 1);
  const strokeDashoffset = circumference - percentage * circumference;

  const isOverSpeed = currentSpeed > speedLimit;

  // State for user-defined custom speed limit persisted locally
  const [customLimit, setCustomLimit] = React.useState<number | "">(() => {
    const saved = localStorage.getItem("custom_speed_limit");
    return saved ? Number(saved) : "";
  });

  const isCustomOverSpeed = typeof customLimit === "number" && customLimit > 0 && currentSpeed > customLimit;

  // Presets for easy one-tap simulated speed adjustment
  const speedPresets = [
    { label: "STOP", speed: 0 },
    { label: "SLOW", speed: 20 },
    { label: "CRUISE", speed: 45 },
    { label: "FAST", speed: 70 },
  ];

  return (
    <div 
      id="hud-speedometer-gauge" 
      className={`bg-[#101010]/95 backdrop-blur-md rounded-2xl p-2.5 shadow-xl flex flex-col relative w-full text-white overflow-hidden transition-all duration-300 border ${
        isCustomOverSpeed 
          ? "border-red-500 ring-2 ring-red-500/10 shadow-[0_0_15px_rgba(239,68,68,0.35)] animate-pulse" 
          : "border-white/10"
      }`}
    >
      {/* Decorative pulse background if overspeeding either limits */}
      {(isOverSpeed || isCustomOverSpeed) && (
        <div className="absolute inset-0 bg-red-650/5 animate-pulse pointer-events-none" />
      )}

      {/* Header Info */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1">
          <Gauge className={`w-3.5 h-3.5 ${isOverSpeed || isCustomOverSpeed ? "text-red-500 animate-bounce" : "text-amber-500"}`} />
          <span className="text-[9px] font-black uppercase tracking-wider text-gray-300">Live Speed HUD</span>
        </div>
        <div className="flex items-center gap-1">
          <span className={`inline-block h-1 w-1 rounded-full ${isSimulating ? "bg-amber-400 animate-ping" : "bg-emerald-400"}`} />
          <span className="text-[7.5px] font-mono text-gray-500 uppercase">
            {isSimulating ? "SIMULATOR" : "GPS READ"}
          </span>
        </div>
      </div>

      {/* Speedometer Circles Grid */}
      <div className="flex items-center justify-center gap-2 py-0.5">
        {/* SVG Circular Gauge */}
        <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
          <svg className="w-full h-full transform -rotate-90">
            {/* Background Circle */}
            <circle
              cx="40"
              cy="40"
              r={radius}
              className="stroke-white/5"
              strokeWidth="6"
              fill="transparent"
            />
            {/* Limit Warning Arc */}
            <circle
              cx="40"
              cy="40"
              r={radius}
              className="stroke-amber-500/10"
              strokeWidth="4"
              strokeDasharray={`${(speedLimit / maxVisualSpeed) * circumference} ${circumference}`}
              fill="transparent"
            />
            {/* Color-changing Progress Circle */}
            <circle
              cx="40"
              cy="40"
              r={radius}
              className={`transition-all duration-300 ${
                isOverSpeed || isCustomOverSpeed
                  ? "stroke-red-500 filter drop-shadow-[0_0_4px_rgba(239,68,68,0.5)]" 
                  : "stroke-emerald-400 filter drop-shadow-[0_0_3px_rgba(52,211,153,0.3)]"
              }`}
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          {/* Central Speed Numerical Indicator */}
          <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
            <span className={`text-xl font-mono font-black tracking-tighter ${isOverSpeed || isCustomOverSpeed ? "text-red-400 scale-105 animate-pulse" : "text-white"}`}>
              {currentSpeed}
            </span>
            <span className="text-[7.5px] font-bold text-gray-400 tracking-wider -mt-1.5 uppercase">km/h</span>
          </div>
        </div>

        {/* Info Sidebar Section inside Gauge Component */}
        <div className="flex-1 flex flex-col justify-center min-w-0 space-y-1">
          {/* Current Zone speed regulation details */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-1 select-none text-[8.5px]">
            <span className="text-[7.5px] font-mono text-gray-400 tracking-wider uppercase block">Zone Limit</span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="h-4.5 w-4.5 rounded-full border border-red-500 flex items-center justify-center bg-white text-black font-black font-mono text-[8px] shadow shrink-0">
                {speedLimit}
              </span>
              <div className="min-w-0">
                <span className="text-[7px] text-white font-extrabold truncate block w-20 leading-tight">
                  {zoneName}
                </span>
              </div>
            </div>
          </div>

          {/* Custom Speed Limit manual threshold */}
          <div className={`border rounded-xl p-1.5 select-none transition ${isCustomOverSpeed ? "bg-red-950/20 border-red-500/30" : "bg-white/5 border-white/10"}`}>
            <span className={`text-[8px] font-mono tracking-wider uppercase block ${isCustomOverSpeed ? "text-red-400" : "text-gray-400"}`}>Set Custom Limit</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <input
                type="number"
                placeholder="Set manual speed km/h..."
                value={customLimit}
                onChange={(e) => {
                  const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                  setCustomLimit(val);
                  if (val === "" || val === 0) {
                    localStorage.removeItem("custom_speed_limit");
                  } else {
                    localStorage.setItem("custom_speed_limit", String(val));
                  }
                }}
                className={`w-full bg-black/40 border rounded-lg px-2 py-0.5 text-[10.5px] font-mono font-bold text-center text-white focus:outline-none transition ${isCustomOverSpeed ? "border-red-500/50 focus:border-red-500 text-red-300" : "border-white/10 focus:border-amber-500/50"}`}
              />
            </div>
          </div>

          {/* Dynamic alarm panel if speeding */}
          {isOverSpeed ? (
            <div className="bg-red-500/15 border border-red-500/30 p-1.5 rounded-xl flex items-center gap-1 animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] font-black text-red-400 uppercase block leading-none">OVER ZONE LIMIT!</span>
                <span className="text-[7.5px] text-red-200 block mt-0.5 leading-none">Zone Maximum Exceeded!</span>
              </div>
            </div>
          ) : isCustomOverSpeed ? (
            <div className="bg-red-500/15 border border-red-500/30 p-1.5 rounded-xl flex items-center gap-1 animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] font-black text-red-400 uppercase block leading-none">CUSTOM LIMIT EXCEEDED!</span>
                <span className="text-[7.5px] text-red-200 block mt-0.5 leading-none">Your safe speed cap reached!</span>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-500/5 border border-emerald-500/10 p-1.5 rounded-xl flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] font-black text-emerald-400 uppercase block leading-none">SAFE SPEED</span>
                <span className="text-[7.5px] text-gray-400 block mt-0.5 leading-none">Complying with enforcements</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic rolling acceleration pattern tracking chart */}
      <SpeedHistoryChart
        currentSpeed={currentSpeed}
        speedLimit={speedLimit}
        customLimit={customLimit}
      />

      {/* Simulator Interface Panel */}
      <div className="mt-2.5 pt-2.5 border-t border-white/5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isSimulating}
              onChange={(e) => onToggleSimulate(e.target.checked)}
              className="rounded border-white/10 bg-[#1a1a1a] text-amber-500 focus:ring-amber-500 h-3 w-3"
            />
            <span className="text-[10px] text-gray-300 font-bold uppercase hover:text-white transition">Enable Custom Speed Slider</span>
          </label>

          {isSimulating && (
            <button
              onClick={onToggleDrift}
              className={`px-2 py-0.5 rounded text-[8px] font-black border uppercase tracking-wider transition ${
                isDrifting 
                  ? "bg-amber-500 text-black border-amber-600 animate-pulse" 
                  : "bg-white/5 text-gray-300 border-white/10 hover:border-white/20"
              }`}
              title="Drift marker along compass angle path automatic"
            >
              {isDrifting ? "⏸ Driving" : "▶ Start Drive"}
            </button>
          )}
        </div>

        {isSimulating && (
          <div className="space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
            {/* Slider */}
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-gray-500 font-mono">0</span>
              <input
                type="range"
                min="0"
                max="120"
                step="2"
                value={currentSpeed}
                onChange={(e) => onSetSimulatedSpeed(Number(e.target.value))}
                className="flex-1 accent-amber-500 bg-[#1a1a1a] h-1 rounded-lg cursor-ew-resize focus:outline-none"
              />
              <span className="text-[9px] text-gray-500 font-mono">120</span>
            </div>

            {/* Presets Grid */}
            <div className="grid grid-cols-4 gap-1 pt-0.5">
              {speedPresets.map((pr) => (
                <button
                  key={pr.label}
                  onClick={() => onSetSimulatedSpeed(pr.speed)}
                  className={`py-1 text-[9px] font-bold rounded-lg border transition ${
                    currentSpeed === pr.speed
                      ? "bg-amber-500/15 text-amber-400 border-amber-500/25 font-black shadow-inner"
                      : "bg-[#161616] text-gray-400 border-white/5 hover:border-white/10 hover:text-white"
                  }`}
                >
                  {pr.speed} <span className="text-[8px] font-medium text-gray-500 font-mono">k/h</span>
                </button>
              ))}
            </div>
            
            {isDrifting && (
              <p className="text-[8.5px] text-orange-400 select-none animate-pulse-slow text-center">
                🚗 Automated Cruise: Teleporting user position vector slowly at {currentSpeed} km/h...
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
