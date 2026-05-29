import { Volume2, Bookmark, Flame, ShieldAlert, ShieldCheck, HelpCircle } from "lucide-react";
import { ActiveAlert } from "../types";
import { motion, AnimatePresence } from "motion/react";

interface AlertBannerProps {
  alerts: ActiveAlert[];
  voiceEnabled: boolean;
  onBookmark: (alert: ActiveAlert) => void;
  savedIds: string[];
}

export default function AlertBanner({
  alerts,
  voiceEnabled,
  onBookmark,
  savedIds,
}: AlertBannerProps) {
  if (alerts.length === 0) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="bg-[#121212] border border-emerald-500/20 rounded-2xl p-4 text-center shadow-lg flex items-center justify-center gap-3"
      >
        <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="text-left">
          <h4 className="font-bold text-white text-xs">All Clear – Safe Road Zone</h4>
          <p className="text-[10px] text-gray-400 mt-0.5">No strict silent lanes, local school zones, or active towing enforcements detected around your current GPS bounds.</p>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-2.5 overflow-hidden">
      <AnimatePresence initial={false} mode="popLayout">
        {alerts.map((alert) => {
          let severityStyle = "bg-[#121212] text-gray-200 border-white/10";
          let iconMarkup = <HelpCircle className="w-4 h-4 text-sky-400" />;
          let titleStyle = "text-white";
          let msgStyle = "text-gray-400";
          const isHighSeverity = alert.severity === "danger" || alert.severity === "warning";
          
          if (alert.severity === "danger") {
            severityStyle = "bg-rose-950/40 text-rose-100 border-rose-500/30 shadow-lg shadow-rose-950/20";
            iconMarkup = <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse" />;
            titleStyle = "text-rose-200 font-bold";
            msgStyle = "text-rose-300";
          } else if (alert.severity === "warning") {
            severityStyle = "bg-amber-950/30 text-amber-100 border-amber-500/20 shadow-md";
            iconMarkup = <Flame className="w-4 h-4 text-amber-400 animate-pulse" />;
            titleStyle = "text-amber-200 font-bold";
            msgStyle = "text-amber-300";
          }

          const isSaved = savedIds.includes(alert.id);

          return (
            <motion.div
              layout
              key={alert.id}
              initial={isHighSeverity ? { y: -120, opacity: 0, scale: 0.94 } : { y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -40, opacity: 0, scale: 0.96 }}
              transition={{
                type: "spring",
                stiffness: isHighSeverity ? 320 : 220,
                damping: isHighSeverity ? 22 : 26,
                mass: 0.9
              }}
              className={`p-3.5 rounded-2xl border ${severityStyle} shadow-sm transition-shadow hover:shadow-md flex flex-col md:flex-row gap-3 items-start md:items-center`}
            >
              {/* Left Tag */}
              <div className="flex gap-2.5 items-center flex-1">
                <div className="p-2 rounded-xl bg-white/5 border border-white/10 shadow-inner shrink-0">
                  {iconMarkup}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className={`text-xs tracking-tight ${titleStyle}`}>{alert.title}</h4>
                    <span className="text-[8px] font-mono px-1.5 py-0.5 rounded-md bg-amber-500 text-black font-extrabold uppercase shrink-0">
                      {alert.badge}
                    </span>
                  </div>
                  <p className={`text-[10px] my-1 ${msgStyle} leading-relaxed font-sans`}>{alert.message}</p>
                </div>
              </div>

              {/* Right Buttons */}
              <div className="md:ml-auto flex items-center gap-1.5 self-end md:self-auto shrink-0 pt-2 lg:pt-0">
                {voiceEnabled && (
                  <div 
                    className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl py-1 px-2 text-[9px] text-gray-300 transition shadow-2xs group"
                    title="Spoken audio cue ready for this restriction zone"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition" />
                    <span className="font-semibold hidden lg:inline">Voice Active</span>
                  </div>
                )}

                <button
                  onClick={() => onBookmark(alert)}
                  disabled={isSaved}
                  className={`py-1 px-2 border rounded-xl flex items-center justify-center gap-1 text-[9px] font-bold shadow-2xs transition duration-150 ${
                    isSaved
                      ? "bg-white/5 text-gray-500 border-white/5 cursor-not-allowed"
                      : "bg-white/10 hover:bg-white/15 text-white border-white/10 hover:border-white/20"
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isSaved ? "fill-emerald-500 text-emerald-500 border-transparent" : "text-gray-400"}`} />
                  <span>{isSaved ? "Saved" : "Save Rule"}</span>
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
