import React, { useState, useEffect, useRef } from "react";
import * as d3 from "d3";

interface SpeedHistoryChartProps {
  currentSpeed: number;
  speedLimit: number;
  customLimit: number | "";
}

export default function SpeedHistoryChart({
  currentSpeed,
  speedLimit,
  customLimit,
}: SpeedHistoryChartProps) {
  // Capture historical speed record inside a rolling 60-second array
  const [history, setHistory] = useState<{ time: number; speed: number }[]>(() => {
    const now = Date.now();
    return Array.from({ length: 60 }, (_, i) => ({
      time: now - (59 - i) * 1000,
      speed: currentSpeed,
    }));
  });

  const speedRef = useRef(currentSpeed);
  useEffect(() => {
    speedRef.current = currentSpeed;
  }, [currentSpeed]);

  // Rolling 60s sampling interval
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setHistory((prev) => {
        // Keep data points within the last 60 seconds
        const filtered = prev.filter((item) => now - item.time < 60000);
        return [...filtered, { time: now, speed: speedRef.current }];
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Dimensions of the responsive D3 viewport
  const width = 320;
  const height = 75;
  const padding = { top: 8, right: 10, bottom: 18, left: 24 };

  // Determine scale domains by mapping arrays to raw number types
  const times = history.map((d) => d.time);
  const speeds = history.map((d) => d.speed);

  const timeDomain = d3.extent(times) as [number, number];
  
  // Calculate max speed in history to scale dynamically, but bound to at least 80/custom limit
  const maxHistorySpeed = Number(d3.max(speeds)) || 0;
  const upperLimitBound = Number(customLimit) > 0 ? Number(customLimit) : (Number(speedLimit) || 0);
  const maxScaleSpeed = Math.max(80, upperLimitBound, maxHistorySpeed) + 10;

  // D3 Scales lookup
  const xScale = d3
    .scaleLinear()
    .domain(timeDomain[0] !== undefined ? timeDomain : [Date.now() - 60000, Date.now()])
    .range([padding.left, width - padding.right]);

  const yScale = d3
    .scaleLinear()
    .domain([0, maxScaleSpeed])
    .range([height - padding.bottom, padding.top]);

  // Generators for Path lines and closed area shapes
  const lineGenerator = d3
    .line<{ time: number; speed: number }>()
    .x((d) => xScale(d.time))
    .y((d) => yScale(d.speed))
    .curve(d3.curveMonotoneX);

  const areaGenerator = d3
    .area<{ time: number; speed: number }>()
    .x((d) => xScale(d.time))
    .y0(height - padding.bottom)
    .y1((d) => yScale(d.speed))
    .curve(d3.curveMonotoneX);

  const linePath = lineGenerator(history) || "";
  const areaPath = areaGenerator(history) || "";

  // Dynamic visual states
  const hasCustomLimit = typeof customLimit === "number" && customLimit > 0;
  const isOverZoneLimit = currentSpeed > speedLimit;
  const isOverCustomLimit = hasCustomLimit && currentSpeed > (customLimit as number);
  const isDangerState = isOverZoneLimit || isOverCustomLimit;

  // Highlight color based on speed status
  const themeColor = isDangerState ? "#f87171" : "#34d399"; // Red-400 vs Emerald-400
  const gradientId = isDangerState ? "speedHistoryDanger" : "speedHistorySafe";

  return (
    <div className="bg-black/30 border border-white/5 rounded-xl p-2.5 mt-2 select-none">
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="text-[8px] font-mono tracking-widest text-gray-400 uppercase">
          60-Second Accel Pattern
        </span>
        <div className="flex items-center gap-1.5 font-mono text-[7.5px] text-gray-500">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Safe
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" /> Danger
          </span>
        </div>
      </div>

      <div className="relative h-[75px] w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full overflow-visible"
        >
          <defs>
            {/* Safe Speed Area Gradient */}
            <linearGradient id="speedHistorySafe" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>

            {/* Danger Speed Area Gradient */}
            <linearGradient id="speedHistoryDanger" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#ef4444" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <line
            x1={padding.left}
            y1={yScale(0)}
            x2={width - padding.right}
            y2={yScale(0)}
            className="stroke-white/10"
            strokeWidth="1"
          />
          <line
            x1={padding.left}
            y1={yScale(maxScaleSpeed / 2)}
            x2={width - padding.right}
            y2={yScale(maxScaleSpeed / 2)}
            className="stroke-white/[0.03]"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          <line
            x1={padding.left}
            y1={yScale(maxScaleSpeed)}
            x2={width - padding.right}
            y2={yScale(maxScaleSpeed)}
            className="stroke-white/[0.03]"
            strokeWidth="1"
            strokeDasharray="2 2"
          />

          {/* Alert reference thresholds */}
          {/* Zone Speed Limit reference line */}
          {speedLimit > 0 && speedLimit <= maxScaleSpeed && (
            <g>
              <line
                x1={padding.left}
                y1={yScale(speedLimit)}
                x2={width - padding.right}
                y2={yScale(speedLimit)}
                className="stroke-amber-500/40"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={width - padding.right - 2}
                y={yScale(speedLimit) - 2}
                className="fill-amber-500/60 font-mono text-[7px] font-bold text-right"
                textAnchor="end"
              >
                Limit: {speedLimit}
              </text>
            </g>
          )}

          {/* Custom user safety speed limit reference line */}
          {hasCustomLimit && (customLimit as number) <= maxScaleSpeed && (
            <g>
              <line
                x1={padding.left}
                y1={yScale(customLimit as number)}
                x2={width - padding.right}
                y2={yScale(customLimit as number)}
                className="stroke-red-500/50"
                strokeWidth="1"
                strokeDasharray="4 3"
              />
              <text
                x={padding.left + 5}
                y={yScale(customLimit as number) - 2}
                className="fill-red-400 font-mono text-[7px] font-bold"
                textAnchor="start"
              >
                Custom: {customLimit}
              </text>
            </g>
          )}

          {/* Shaded Area underneath curve */}
          <path
            d={areaPath}
            fill={`url(#${gradientId})`}
            className="transition-all duration-300"
          />

          {/* Line string curve path representing speed changes */}
          <path
            d={linePath}
            fill="none"
            stroke={themeColor}
            strokeWidth="2"
            strokeLinecap="round"
            className="transition-all duration-300"
          />

          {/* Y Axis ticks / text indices */}
          <text
            x={padding.left - 5}
            y={yScale(0) + 2}
            className="fill-gray-500 font-mono text-[7px]"
            textAnchor="end"
          >
            0
          </text>
          <text
            x={padding.left - 5}
            y={yScale(maxScaleSpeed / 2) + 2}
            className="fill-gray-500 font-mono text-[7px]"
            textAnchor="end"
          >
            {Math.round(maxScaleSpeed / 2)}
          </text>
          <text
            x={padding.left - 5}
            y={yScale(maxScaleSpeed) + 2}
            className="fill-gray-500 font-mono text-[7px]"
            textAnchor="end"
          >
            {Math.round(maxScaleSpeed)}
          </text>

          {/* Real-time pulse overlay at the latest coordinate endpoint */}
          {history.length > 0 && (
            <g>
              <circle
                cx={xScale(history[history.length - 1].time)}
                cy={yScale(history[history.length - 1].speed)}
                r="3"
                fill={themeColor}
              />
              {isDangerState && (
                <circle
                  cx={xScale(history[history.length - 1].time)}
                  cy={yScale(history[history.length - 1].speed)}
                  r="6"
                  fill="none"
                  stroke={themeColor}
                  className="animate-ping"
                  strokeWidth="0.75"
                />
              )}
            </g>
          )}

          {/* X Axis boundaries (Simple timeline label) */}
          <text
            x={padding.left}
            y={height - 4}
            className="fill-gray-650 font-mono text-[6.5px]"
            textAnchor="start"
          >
            -60s ago
          </text>
          <text
            x={width - padding.right}
            y={height - 4}
            className="fill-gray-650 font-mono text-[6.5px]"
            textAnchor="end"
          >
            Now (km/h)
          </text>
        </svg>
      </div>
    </div>
  );
}
