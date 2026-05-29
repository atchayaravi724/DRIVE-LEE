import { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, Sparkles, AlertCircle, Trash2, HelpCircle } from "lucide-react";
import { ChatMessage, MapElement } from "../types";

interface AIAssistantProps {
  lat: number;
  lng: number;
  mode: string;
  nearbyElements: MapElement[];
}

const defaultSuggestions = [
  "Can I park here?",
  "What is the speed limit?",
  "Helmet violation fine?",
  "Drunk driving penalty?",
  "Is this a silent zone?",
];

export default function AIAssistant({ lat, lng, mode, nearbyElements }: AIAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "👋 **Welcome to DriveLegal AI Assistant!** I am grounded with your live coordinates and surrounding road attributes. Ask me any traffic rule or MVA fine query for this location!\n\n*Note: Safety first! Never type or consult this legal panel while actively steering!*",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      engine: "System"
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: "msg-" + Date.now(),
      sender: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          lat,
          lng,
          selectedMode: mode,
          nearbyElements: nearbyElements.reduce((acc: any, cur) => {
            acc[cur.type] = acc[cur.type] || [];
            acc[cur.type].push({ name: cur.name, distance: cur.distance });
            return acc;
          }, {})
        }),
      });

      if (!response.ok) {
        throw new Error("API call failed");
      }

      const data = await response.json();
      const botMsg: ChatMessage = {
        id: "msg-" + Date.now() + "-bot",
        sender: "bot",
        text: data.reply || "I couldn't process this request.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        engine: data.engine || "Gemini 3.5 Flash",
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      console.error("Chatbot query error:", err);
      // Fallback message inside component
      const errorMsg: ChatMessage = {
        id: "msg-" + Date.now() + "-err",
        sender: "bot",
        text: "🧑‍⚖️ **Local Law Office Mode:**\nAn error occurred reaching the cloud servers, but here is standard Indian road guidance:\n- **No Parking:** Keep vehicles clear of intersections and yellow indicators.\n- **Helmet fine:** ₹1,000 under MVA Sec 194D.\n- **Drunk Driving:** ₹10,000 fine and up to 6 months jail.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        engine: "Local Fallback"
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: "welcome-reset",
        sender: "bot",
        text: "🧹 **Chat cleared!** Ask me anything else regarding your local travel regulations.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        engine: "System"
      }
    ]);
  };

  return (
    <div className="flex flex-col bg-[#121212] rounded-2xl border border-white/10 shadow-lg overflow-hidden h-[450px]">
      {/* Bot Chat Header */}
      <div className="flex items-center justify-between bg-[#1a1a1a] px-4 py-3 text-white border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="p-1 px-1.5 bg-amber-500 rounded-lg text-[10px] font-mono font-black text-black">
            BOT
          </div>
          <div>
            <h3 className="font-bold text-sm tracking-tight text-white flex items-center gap-1">
              <span>DriveLegal Law Copilot</span>
              <span className="text-amber-500">.</span>
            </h3>
            <p className="text-[10px] text-gray-400">Indian Motor Vehicles Act Specialist</p>
          </div>
        </div>
        <button 
          onClick={clearChat}
          className="p-1.5 hover:bg-white/5 rounded-lg text-gray-500 hover:text-red-400 transition"
          title="Clear Conversation"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Messages Zone */}
      <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-[#0a0a0a]/35">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col max-w-[85%] ${
              msg.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"
            }`}
          >
            <div
              className={`px-3 py-2 text-xs rounded-2xl leading-relaxed ${
                msg.sender === "user"
                  ? "bg-amber-500 text-black font-semibold rounded-tr-none shadow-sm"
                  : "bg-[#1c1c1c] text-gray-200 border border-white/10 shadow-md rounded-tl-none whitespace-pre-line"
              }`}
            >
              {msg.text}
            </div>
            
            <div className="flex items-center gap-1.5 mt-1 px-1 text-[9px] text-gray-500 font-medium">
              <span>{msg.timestamp}</span>
              {msg.engine && (
                <>
                  <span>•</span>
                  <span className="text-gray-400 flex items-center gap-0.5">
                    <Sparkles className="w-2.5 h-2.5 text-amber-500 animate-pulse" />
                    {msg.engine}
                  </span>
                </>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 mr-auto bg-[#1c1c1c] py-2 px-3 border border-white/10 rounded-xl shadow-xs text-xs text-gray-400 font-medium max-w-[85%]">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
            </span>
            DriveLegal consulting Motor Vehicles Act database...
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {/* Quick Suggestions Pills */}
      <div className="px-3 py-2 bg-[#1a1a1a] flex items-center gap-1.5 overflow-x-auto border-t border-white/5 scrollbar-none shrink-0">
        <HelpCircle className="w-3.5 h-3.5 text-gray-500 shrink-0" />
        {defaultSuggestions.map((sug, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(sug)}
            className="text-[10px] bg-white/5 border border-white/10 hover:border-white/20 text-gray-300 hover:text-white px-2 py-1 rounded-full whitespace-nowrap transition shrink-0"
          >
            {sug}
          </button>
        ))}
      </div>

      {/* Input Tray */}
      <div className="p-2 border-t border-white/10 flex gap-1.5 bg-[#121212] items-center shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend(input)}
          placeholder="Ask rules: 'Am I allowed to park?', penalty..."
          className="flex-1 md:px-3 px-2 py-1.5 text-xs border border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500/40 bg-[#1c1c1c] text-white placeholder-gray-500"
        />
        <button
          onClick={() => handleSend(input)}
          disabled={!input.trim() || loading}
          className="p-1.5 bg-amber-500 border border-transparent disabled:bg-white/5 disabled:text-gray-600 hover:bg-amber-600 text-black rounded-xl transition duration-150 ease-in-out shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
