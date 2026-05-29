import { Bookmark, AlertTriangle, ShieldCheck, ThumbsUp, Trash2, ExternalLink } from "lucide-react";
import { SavedRule, TrafficReport } from "../types";

interface SavedBookmarksProps {
  savedRules: SavedRule[];
  onDeleteRule: (id: string) => void;
  trafficReports: TrafficReport[];
  onUpvoteReport: (id: string) => void;
}

export default function SavedBookmarks({
  savedRules,
  onDeleteRule,
  trafficReports,
  onUpvoteReport,
}: SavedBookmarksProps) {

  const shareOnWhatsApp = (rule: SavedRule) => {
    const text = `🚨 *Indian Traffic Rule Alert via DriveLegal* %0A%0A*${rule.title}*%0A${rule.description} %0A%0A_Coordinates: ${rule.lat.toFixed(5)}, ${rule.lng.toFixed(5)}_`;
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* SECTION 1: SAVED TRAFFIC CODES & BOOKMARKS */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 shadow-lg flex flex-col min-h-[350px]">
        <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2">
          <Bookmark className="w-4 h-4 text-amber-500" />
          <h3 className="font-bold text-white text-sm tracking-tight flex items-center gap-1">
            <span>Your Saved Bookmarks</span>
            <span className="text-amber-500">.</span>
          </h3>
          <span className="ml-auto text-[10px] bg-amber-500/10 text-amber-400 font-bold px-2 py-0.5 rounded-full">
            {savedRules.length} Bookmarks
          </span>
        </div>

        {savedRules.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-[#1a1a1a]/40 rounded-xl border border-dashed border-white/10">
            <Bookmark className="w-8 h-8 text-gray-600 mb-2" />
            <p className="text-gray-300 font-medium text-xs">No bookmarks saved yet</p>
            <p className="text-[10px] text-gray-500 mt-1 max-w-[210px] leading-relaxed">Save rules from the alerts panel to keep them here for safe, offline road reference.</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {savedRules.map((rule) => {
              let tagColor = "bg-amber-500/10 text-amber-400 border border-amber-500/20";
              if (rule.category === "parking") tagColor = "bg-rose-500/10 text-rose-450 border border-rose-500/20";
              else if (rule.category === "horn") tagColor = "bg-purple-500/10 text-purple-400 border border-purple-500/20";
              else if (rule.category === "school") tagColor = "bg-sky-500/10 text-sky-400 border border-sky-500/10";

              return (
                <div key={rule.id} className="p-2.5 bg-[#1a1a1a]/60 rounded-xl border border-white/5 relative group transition hover:bg-[#1a1a1a] hover:border-white/10">
                  <div className="flex items-start gap-2 max-w-[85%]">
                    <span className={`text-[8.5px] font-bold px-1.5 py-0.5 rounded shrink-0 uppercase tracking-widest ${tagColor}`}>
                      {rule.category}
                    </span>
                    <div>
                      <h4 className="font-bold text-white text-xs">{rule.title}</h4>
                      <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">{rule.description}</p>
                      
                      <div className="flex items-center gap-2 mt-2 text-[9px] text-gray-500 font-mono">
                        <span>LatLng: {rule.lat.toFixed(4)}, {rule.lng.toFixed(4)}</span>
                        <span>•</span>
                        <span>{new Date(rule.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Tray */}
                  <div className="absolute right-2 top-2 flex items-center gap-1">
                    <button
                      onClick={() => shareOnWhatsApp(rule)}
                      className="p-1.5 hover:bg-white/5 text-gray-400 hover:text-emerald-400 rounded transition"
                      title="Share to WhatsApp"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteRule(rule.id)}
                      className="p-1.5 hover:bg-white/5 text-gray-400 hover:text-red-400 rounded transition"
                      title="Delete Bookmark"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: CROWDSOURCED TRAFFIC LOGS & REPORTS */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 shadow-lg flex flex-col min-h-[350px]">
        <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <h3 className="font-bold text-white text-sm tracking-tight flex items-center gap-1">
            <span>Live Crowd Reports</span>
            <span className="text-amber-500">.</span>
          </h3>
          <span className="ml-auto text-[10px] bg-amber-500/10 text-amber-400 font-bold px-2 py-0.5 rounded-full">
            {trafficReports.length} Active Logs
          </span>
        </div>

        {trafficReports.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-[#1a1a1a]/40 rounded-xl border border-dashed border-white/10">
            <AlertTriangle className="w-8 h-8 text-gray-600 mb-2" />
            <p className="text-gray-300 font-medium text-xs">No active reports</p>
            <p className="text-[10px] text-gray-500 mt-1 max-w-[210px] leading-relaxed">Submit new traffic and fine hazards using the warning poster over the HUD map.</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {trafficReports.map((rep) => {
              let typeLabel = "🚧 Police check";
              let typeColor = "border-sky-500/20 bg-sky-500/5 text-sky-200";

              if (rep.reportType === "no_parking") {
                typeLabel = "🚫 Parking Tow Active";
                typeColor = "border-amber-500/20 bg-amber-500/5 text-amber-200";
              } else if (rep.reportType === "jam") {
                typeLabel = "🚗 Traffic Jam Lock";
                typeColor = "border-indigo-500/20 bg-[#1c1a2e]/50 text-indigo-300";
              } else if (rep.reportType === "accident") {
                typeLabel = "💥 Road Collision";
                typeColor = "border-red-500/30 bg-[#2b1616]/50 text-red-300";
              } else if (rep.reportType === "hump") {
                typeLabel = "⚡ Unmarked Speed Hump";
                typeColor = "border-white/10 bg-white/5 text-gray-300";
              }

              return (
                <div key={rep.id} className={`p-2.5 rounded-xl border ${typeColor} flex items-start gap-2.5 shadow-sm relative`}>
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-tight">{typeLabel}</span>
                      <span className="text-[8px] bg-black/45 border border-white/5 text-amber-400 font-mono rounded px-1.5">
                        {rep.severity.toUpperCase()}
                      </span>
                    </div>

                    <h4 className="font-bold text-white text-xs mt-1.5">{rep.roadName}</h4>
                    <p className="text-[10px] text-gray-300 mt-1 bg-black/40 p-2 rounded-lg border border-white/5 italic">"{rep.comment}"</p>

                    <div className="flex items-center gap-3 mt-2 text-[9px] text-gray-500">
                      <span>Reported: {new Date(rep.reportedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  </div>

                  {/* Upvote Pill Button */}
                  <div className="absolute right-3 bottom-2 flex items-center">
                    <button
                      onClick={() => onUpvoteReport(rep.id)}
                      className="px-2 py-0.5 border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 rounded-full flex items-center gap-1.5 text-[9.5px] text-gray-200 hover:text-white transition shadow-sm"
                    >
                      <ThumbsUp className="w-3 h-3 text-amber-500" />
                      <span>Verify ({rep.votes})</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
