import React, { useState, useEffect, useRef } from "react";
import { 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  X, 
  Send, 
  Globe, 
  Sparkles, 
  RotateCcw, 
  HelpCircle, 
  ChevronRight,
  Compass,
  Volume1,
  BookOpen
} from "lucide-react";

interface SiriMessage {
  id: string;
  sender: "user" | "siri" | "system";
  text: string;
  translatedText?: string;
  timestamp: string;
}

interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  voiceLang: string; // SpeechSynthesis language mapping
  recognitionLang: string; // SpeechRecognition language mapping
  placeholder: string;
  siriIntro: string;
  suggestionChips: string[];
}

const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: "en",
    name: "English",
    nativeName: "Global English",
    flag: "🇺🇸",
    voiceLang: "en-US",
    recognitionLang: "en-US",
    placeholder: "Ask Siri about Indian road rules and fines...",
    siriIntro: "Hello! I am your Siri-style traffic bot. Direct me with your voice or type your rules questions.",
    suggestionChips: [
      "What is the helmet fine?",
      "Can I park near a signal?",
      "Drunk driving penalty?",
      "Silent zone speed limit?"
    ]
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    flag: "🇮🇳",
    voiceLang: "hi-IN",
    recognitionLang: "hi-IN",
    placeholder: "यातायात नियमों के बारे में पूछें...",
    siriIntro: "नमस्ते! मैं आपकी सिरी ट्रैफिक बोट हूँ। भारत के सड़क नियमों या जुर्माने के बारे में पूछें।",
    suggestionChips: [
      "बिना हेलमेट का चालान कितना है?",
      "शराब पीकर गाड़ी चलाने का दंड?",
      "क्या परीक्षा केंद्र के पास हॉर्न बजा सकते हैं?",
      "नो पार्किंग में गाड़ी खड़ी करने का जुर्माना?"
    ]
  },
  {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    flag: "🇮🇳",
    voiceLang: "ta-IN",
    recognitionLang: "ta-IN",
    placeholder: "போக்குவரத்து விதிகள் பற்றி கேளுங்கள்...",
    siriIntro: "வணக்கம்! நான் உங்கள் சிரி போக்குவரத்து உதவியாளர். சாலை விதிகள் மற்றும் அபராதங்கள் பற்றி கேளுங்கள்.",
    suggestionChips: [
      "ஹெல்மெட் போடாவிட்டால் அபராதம் என்ன?",
      "மது அருந்திவிட்டு ஓட்டினால் தண்டனை?",
      "சிக்னலில் பார்க்கிங் செய்யலாமா?",
      "பள்ளி அருகில் வேகக் கட்டுப்பாடு என்ன?"
    ]
  },
  {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    flag: "🇮🇳",
    voiceLang: "te-IN",
    recognitionLang: "te-IN",
    placeholder: "ట్రాఫిక్ నిబంధనల గురించి అడగండి...",
    siriIntro: "నమస్తే! నేను మీ పిక్ ట్రాఫిక్ కో-పైలట్ ని. జరిమానాలు మరియు వాహన నియమాల గురించి అడగండి.",
    suggestionChips: [
      "హెల్మెట్ లేకపోతే చలాన్ ఎంత?",
      "ట్రిపుల్ రైడింగ్ జరిమానా ఎంత?",
      "నో పార్కింగ్ వద్ద బండి నిలిపితే చలానా?",
      "మహిళా డ్రైవర్ల నిబంధనలు ఏమిటి?"
    ]
  },
  {
    code: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    flag: "🇮🇳",
    voiceLang: "kn-IN",
    recognitionLang: "kn-IN",
    placeholder: "ರಸ್ತೆ ಸಂಚಾರ ನಿಯಮಗಳ ಬಗ್ಗೆ ಕೇಳಿ...",
    siriIntro: "ನಮಸ್ಕಾರ! ರಸ್ತೆ ಸಂಚಾರ ಸುರಕ್ಷತೆ ಮತ್ತು ದಂಡದ ವಿವರ ತಿಳಿಸಲು ನಾನು ಇಲ್ಲಿದ್ದೇನೆ.",
    suggestionChips: [
      "ಹೆಲ್ಮೆಟ್ ಧರಿಸದಿದ್ದರೆ ದಂಡ ಎಷ್ಟು?",
      "ನೋ ಪಾರ್ಕಿಂಗ್ ಸ್ಥಳದಲ್ಲಿ ದಂಡ?",
      "ಕುಡಿದು ವಾಹನ ಚಾಲನೆ ಶಿಕ್ಷೆ ಏನು?",
      "ಸಿಗ್ನಲ್ ಜಂಪ್ ಮಾಡಿದರೆ ಚಲನ್ ಎಷ್ಟು?"
    ]
  },
  {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    flag: "🇮🇳",
    voiceLang: "mr-IN",
    recognitionLang: "mr-IN",
    placeholder: "ट्रॅफिक नियमांबद्दल विचारा...",
    siriIntro: "नमस्कार! मी वाहतूक नियमांची माहिती देणारी तुमची सिरी आहे. विचारा आणि सुरक्षित रहा.",
    suggestionChips: [
      "विना हेल्मेट चालान किती आहे?",
      "नो पार्किंग मधील दंडाची रक्कम?",
      "वेगाचे उल्लंघन केल्यास काय होते?",
      "लायसन्स नसताना गाडी चालवल्यास दंड?"
    ]
  },
  {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    flag: "🇮🇳",
    voiceLang: "gu-IN",
    recognitionLang: "gu-IN",
    placeholder: "ટ્રાફિક નિયમો વિશે પૂછો...",
    siriIntro: "નમસ્તે! હું ભારત ના તમામ માર્ગ સૂચનો અને દંડ સાફ કરવા માટે તૈયાર છું.",
    suggestionChips: [
      "હેલ્મેટ વગર દંડ કેટલો થાય?",
      "રસ્તા પર ઓવર સ્પીડિંગ ચાર્જ?",
      "નજીકના સાયલન્ટ ઝોન નિયમો?",
      "જો ત્રણ સવારી હોય તો દંડ કેટલો?"
    ]
  },
  {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    flag: "🇮🇳",
    voiceLang: "bn-IN",
    recognitionLang: "bn-IN",
    placeholder: "ট্রাফিক নিয়ম সম্পর্কে জানুন...",
    siriIntro: "নমস্কার! আমি ট্রাফিক আইন ও মোটর ভেহিকেলস অ্যাক্ট বিষয়ের সহায়ক। জিজ্ঞাসা করুন।",
    suggestionChips: [
      "হেলমেট না পরলে কত জরিমানা?",
      "নো পার্কিং জোন এর নিয়ম কি?",
      "মদ্যপ গাড়ি চালানোর সাজা কি?",
      "লাইসেন্স ছাড়া বাইক চালালে জরিমানা?"
    ]
  },
  {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    flag: "🇮🇳",
    voiceLang: "ml-IN",
    recognitionLang: "ml-IN",
    placeholder: "ട്രാഫിക് നിയമങ്ങൾ ചോദിക്കൂ...",
    siriIntro: "ഹലോ! റോഡ് നിയമങ്ങളെക്കുറിച്ചും മോട്ടോർ വാഹന വകുപ്പ് പിഴകളെക്കുറിച്ചും ചോദിക്കാം.",
    suggestionChips: [
      "ഹെൽമറ്റ് ഇല്ലെങ്കിൽ പിഴ എത്ര?",
      "മദ്യപിച്ച് വാഹനം ഓടിച്ചാൽ ശിക്ഷ?",
      "നോ പാർക്കിങ്ങിൽ വണ്ടി നിർത്തിയാൽ?",
      "ലൈസൻസ് ഇല്ലാതെ ഓടിച്ചാൽ?"
    ]
  }
];

export default function SiriChatbot({ 
  currentLat, 
  currentLng, 
  nearbyElements, 
  mode,
  voiceEnabled = true,
  onToggleVoice
}: { 
  currentLat: number; 
  currentLng: number; 
  nearbyElements: any[]; 
  mode: string; 
  voiceEnabled?: boolean;
  onToggleVoice: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState<LanguageOption>(SUPPORTED_LANGUAGES[0]);
  const [messages, setMessages] = useState<SiriMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const voiceMuted = !voiceEnabled;
  const [speechSupported, setSpeechSupported] = useState(false);

  // New states for live GPS tracking auto alert push details
  const [autoTrackRules, setAutoTrackRules] = useState<boolean>(false);
  const lastScannedLocRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastScannedTimeRef = useRef<number>(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Send automatic coordinates feedback detailing safety instructions as user travels
  const sendAutomaticLocationDetails = async (lat: number, lng: number) => {
    const now = Date.now();
    // Throttle checks to at most once per 45 seconds to keep API safe from 429 exhausted errors
    if (now - lastScannedTimeRef.current < 45000) {
      console.log("GPS rules auto-update skipped due to rate throttling.");
      return;
    }
    lastScannedTimeRef.current = now;

    setIsLoading(true);
    try {
      const pointNames = nearbyElements
        .slice(0, 3)
        .map(el => `${el.name || el.type} (${Math.round(el.distance)}m away)`)
        .join(", ");
      
      const promptText = `I have traveled/moved to coordinates ${lat.toFixed(5)}, ${lng.toFixed(5)}. Transport mode: ${mode}. Nearby landmarks: ${pointNames || "Open street"}. State the speed guidelines, muted zones enforcement, and typical high fines applying right here in simple, short bullet points. Translate this response into ${selectedLang.name}.`;

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: promptText,
          lat: lat,
          lng: lng,
          selectedMode: mode,
          nearbyElements: nearbyElements.reduce((acc: any, cur) => {
            acc[cur.type] = acc[cur.type] || [];
            acc[cur.type].push({ name: cur.name, distance: cur.distance });
            return acc;
          }, {})
        })
      });

      if (!response.ok) throw new Error("Auto location request failed");

      const resJson = await response.json();
      const botResponse = resJson.reply || "Location tracking rules scanned successfully.";

      const updateMessage: SiriMessage = {
        id: `siri-auto-${Date.now()}`,
        sender: "siri",
        text: `📍 GPS Auto-Update (${lat.toFixed(4)}, ${lng.toFixed(4)}):\n${botResponse}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };

      setMessages(prev => {
        // limit history size to prevent list overflow on driving mode
        const safePrev = prev.length > 25 ? prev.slice(prev.length - 15) : prev;
        return [...safePrev, updateMessage];
      });

      speakTextOut(botResponse);
    } catch (err) {
      console.warn("Automatic driving updates error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Perform dynamic tracking whenever live GPS coordinates shift
  useEffect(() => {
    if (!autoTrackRules) return;

    if (lastScannedLocRef.current) {
      const latDiff = Math.abs(currentLat - lastScannedLocRef.current.lat);
      const lngDiff = Math.abs(currentLng - lastScannedLocRef.current.lng);
      // threshold: roughly 110 meters of actual travel to avoid GPS error jitter
      if (latDiff < 0.0010 && lngDiff < 0.0010) {
        return;
      }
    }

    lastScannedLocRef.current = { lat: currentLat, lng: currentLng };
    sendAutomaticLocationDetails(currentLat, currentLng);
  }, [currentLat, currentLng, autoTrackRules]);

  // Detect availability of Web Speech Recognition
  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      setSpeechSupported(true);
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = selectedLang.recognitionLang;

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onerror = (e: any) => {
        console.warn("Speech recognition error:", e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          handleUserQuery(transcript);
        }
      };

      recognitionRef.current = rec;
    }

    // Set greeting based on selected language
    setMessages([
      {
        id: "intro-siri",
        sender: "siri",
        text: selectedLang.siriIntro,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      }
    ]);
  }, []);

  // Sync speech recognition language when selected language shifts
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = selectedLang.recognitionLang;
    }
    
    // Auto greet again when language switches
    setMessages([
      {
        id: `intro-siri-${selectedLang.code}`,
        sender: "siri",
        text: selectedLang.siriIntro,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      }
    ]);
    
    // Stop speaking old speech if any
    stopSpeaking();
  }, [selectedLang]);

  // Scroll to bottom of siri container
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading, isSpeaking, isListening]);

  // Clean markdown asterisks and hash labels to speak text smoothly
  const prepareTextForSpeech = (text: string): string => {
    return text
      .replace(/\*\*/g, "")
      .replace(/\*/g, "")
      .replace(/#/g, "")
      .replace(/₹/g, "Rupees ")
      .replace(/Rs\./gi, "Rupees ")
      .replace(/[^a-zA-Z0-9\s.,\/?:!'"\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0980-\u09FF]/g, ""); // keeping Hindi, Tamil, Telugu, Kannada, Malayalam, Bengali characters
  };

  // Speaks out the bot response in the designated language accent
  const speakTextOut = (text: string) => {
    if (voiceMuted || !("speechSynthesis" in window)) return;

    // Shut up any prior speech
    window.speechSynthesis.cancel();

    const clean = prepareTextForSpeech(text);
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = selectedLang.voiceLang;
    u.rate = 1.0;
    u.pitch = 1.05;

    u.onstart = () => {
      setIsSpeaking(true);
    };

    u.onend = () => {
      setIsSpeaking(false);
    };

    u.onerror = () => {
      setIsSpeaking(false);
    };

    utteranceRef.current = u;
    window.speechSynthesis.speak(u);
  };

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  // Start Mic Listening state
  const toggleListening = () => {
    if (!speechSupported || !recognitionRef.current) {
      alert("Microphone text speech input is not fully supported in this browser version. Please type your query!");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      // Pause speaking
      stopSpeaking();
      try {
        recognitionRef.current.start();
      } catch (e) {
        // restart
        recognitionRef.current.stop();
        setTimeout(() => recognitionRef.current.start(), 200);
      }
    }
  };

  // Submit query text to our backend with localized guidance
  const handleUserQuery = async (queryText: string) => {
    if (!queryText.trim() || isLoading) return;

    const userMessage: SiriMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: queryText,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);
    stopSpeaking();

    try {
      // Modify message prompt so Gemini returns the rules translated directly to user's desired language
      const languageInstruction = selectedLang.code !== "en" 
        ? `\nIMPORTANT: Please write your answer completely in ${selectedLang.name} language (${selectedLang.nativeName}). Try to keep it highly friendly, clear, concise, and structured. Highlight MVA Section act details and exact fine rupees.`
        : `\nReply clearly with precise bullet details and fine rupees.`;

      const finalQuery = `${queryText}${languageInstruction}`;

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: finalQuery,
          lat: currentLat,
          lng: currentLng,
          selectedMode: mode,
          nearbyElements: nearbyElements.reduce((acc: any, cur) => {
            acc[cur.type] = acc[cur.type] || [];
            acc[cur.type].push({ name: cur.name, distance: cur.distance });
            return acc;
          }, {})
        })
      });

      if (!response.ok) {
        throw new Error("HTTP chat error");
      }

      const resJson = await response.json();
      const botResponse = resJson.reply || "Unable to solve road query.";

      const botMessage: SiriMessage = {
        id: `siri-${Date.now()}`,
        sender: "siri",
        text: botResponse,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };

      setMessages(prev => [...prev, botMessage]);
      speakTextOut(botResponse);

    } catch (err) {
      console.error("Local Siri chat failed:", err);
      // fallback response localized to preferred language roughly
      let localFallback = "Connection offline. Please wear helmets, carry PUC certificates, and respect standard speed limits.";
      if (selectedLang.code === "hi") {
        localFallback = "सर्वर कनेक्शन ऑफ़लाइन है। कृपया हेलमेट पहनें, पीयूसी प्रमाण पत्र साथ रखें और गति सीमा का पालन करें।";
      } else if (selectedLang.code === "ta") {
        localFallback = "சர்வர் இணைப்பு ஆஃப்லைனில் உள்ளது. ஹெல்மெட் அணியுங்கள், வேக வரம்புகளை கடைபிடியுங்கள்.";
      }

      const failMessage: SiriMessage = {
        id: `siri-fail-${Date.now()}`,
        sender: "siri",
        text: localFallback,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };

      setMessages(prev => [...prev, failMessage]);
      speakTextOut(localFallback);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    setMessages([
      {
        id: `clear-${Date.now()}`,
        sender: "system",
        text: "Siri memory refreshed.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      }
    ]);
    stopSpeaking();
  };

  return (
    <>
      {/* 1. COMPACT SIRI ORB FLOATING TRIGGER (Bottom Right) */}
      <div className="fixed bottom-4 right-4 z-[9999] flex flex-col items-end">
        
        {/* Glowing circular Siri Trigger Button */}
        <button
          onClick={() => {
            setIsOpen(!isOpen);
            stopSpeaking();
          }}
          className={`relative h-14 w-14 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 shadow-2xl overflow-hidden cursor-pointer border ${
            isOpen 
              ? "bg-black border-pink-500/50 scale-105" 
              : "bg-[#0b0b12] border-cyan-400/30"
          }`}
          title="Talk with Siri Legal Rules assistant"
          id="siri-floating-orb"
        >
          {/* Neon Radial Gradient Siri Glowing Backdrops */}
          <div className="absolute inset-0 bg-gradient-to-tr from-[#00f2fe]/45 via-[#4facfe]/30 to-[#f355da]/45 animate-spin duration-10000" />
          
          {/* Animated pulsing wave layers underneath */}
          <div className="absolute h-10 w-10 bg-[#00f2fe]/20 rounded-full animate-ping pointer-events-none" />
          {isSpeaking && (
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-400/25 to-pink-500/25 animate-pulse rounded-full pointer-events-none" />
          )}

          {/* Siri Centered Sparkle element */}
          <div className="relative h-6 w-6 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
            {isListening ? (
              <Mic className="w-3.5 h-3.5 text-red-400 animate-pulse" />
            ) : isSpeaking ? (
              <Volume2 className="w-3.5 h-3.5 text-pink-400 animate-bounce" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[#00f2fe]/90 animate-pulse" />
            )}
          </div>

          {/* Small Speech Active Label badge indicator */}
          {!isOpen && (
            <div className="absolute -top-1 -right-1 bg-amber-500 text-[8px] font-black text-black px-1 py-0.5 rounded-full shadow border border-black uppercase tracking-wider scale-90 animate-bounce">
              SIRI
            </div>
          )}
        </button>
      </div>

      {/* 2. CHAT CARD INTERACTIVE DIALOG (Positioned at Bottom-Right corner) */}
      {isOpen && (
        <div 
          id="siri-chat-panel"
          className="fixed bottom-[74px] right-4 w-[340px] sm:w-[380px] h-[500px] bg-[#0c0c10]/95 border-2 border-[#1c1c28] rounded-3xl shadow-[0_15px_60px_rgba(0,0,0,0.8)] z-[99999] flex flex-col overflow-hidden backdrop-blur-xl animate-in fade-in slide-in-from-bottom-5 duration-200"
        >
          {/* Header Bar */}
          <div className="bg-[#12121c] border-b border-white/5 py-3 px-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {/* Siri Visual Orb in Header */}
              <div className="relative h-8 w-8 rounded-full bg-black border border-indigo-500/30 flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-400/40 via-purple-500/45 to-pink-500/40 animate-pulse" />
                <Sparkles className="w-3.5 h-3.5 text-white animate-spin duration-3500 relative" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-extrabold text-xs text-white uppercase tracking-wider">SIRI Assistant</h3>
                  <span className="h-1.5 w-1.5 bg-cyan-400 rounded-full animate-ping" />
                </div>
                <p className="text-[9px] text-gray-400 font-medium">Clear road regulations in your mother tongue</p>
              </div>
            </div>

            {/* Menu options buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={onToggleVoice}
                className={`p-1.5 rounded-lg transition ${
                  voiceMuted ? "bg-red-500/10 text-red-400" : "bg-white/5 text-gray-400 hover:text-white"
                }`}
                title={voiceMuted ? "Unmute Siri speech voice reply" : "Mute Siri speech voice reply"}
              >
                {voiceMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>

              <button
                onClick={handleClearHistory}
                className="p-1.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-lg transition"
                title="Refresh Siri Conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  setIsOpen(false);
                  stopSpeaking();
                }}
                className="p-1.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-lg transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Language Selector Ribbon */}
          <div className="bg-[#0e0e16] border-b border-white/5 px-2.5 py-2 flex items-center justify-between gap-1.5 shrink-0 overflow-x-auto select-none no-scrollbar">
            <div className="flex items-center gap-1 text-[9px] font-mono font-black text-gray-500 shrink-0 uppercase tracking-wider">
              <Globe className="w-3 h-3 text-cyan-400" />
              <span>Language:</span>
            </div>
            
            <div className="flex gap-1 overflow-x-auto no-scrollbar scroll-smooth">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => setSelectedLang(lang)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition ${
                    selectedLang.code === lang.code
                      ? "bg-gradient-to-r from-cyan-400/20 to-indigo-500/25 text-cyan-300 border border-cyan-400/40"
                      : "bg-[#161622] text-gray-450 hover:text-white border border-transparent"
                  }`}
                >
                  <span>{lang.flag}</span>
                  <span>{lang.nativeName}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tracking Status Indicator bar */}
          <div className="bg-[#10101a] border-b border-white/5 px-3 py-1.5 flex items-center justify-between gap-2 shrink-0 select-none">
            <div className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${autoTrackRules ? "bg-cyan-400 animate-pulse" : "bg-gray-650"}`} />
              <div className="min-w-0">
                <span className="text-[9px] font-black text-white uppercase tracking-wider block">
                  {autoTrackRules ? "GPS Auto-Update Enforced" : "Manual Hold Mode"}
                </span>
                <span className="text-[8px] text-gray-400 font-mono block truncate">
                  Lat: {currentLat.toFixed(4)}, Lng: {currentLng.toFixed(4)}
                </span>
              </div>
            </div>
            
            <button
              onClick={() => setAutoTrackRules(!autoTrackRules)}
              className={`px-2 py-0.5 rounded text-[8.5px] font-black border uppercase tracking-wider transition cursor-pointer select-none ${
                autoTrackRules 
                  ? "bg-cyan-500/10 text-cyan-300 border-cyan-500/30" 
                  : "bg-white/5 text-gray-400 border-white/5 hover:border-white/15"
              }`}
              title="Automatically scan and send local safety rules as my current GPS coordinates move"
            >
              {autoTrackRules ? "Active" : "Tap to Auto-Scan"}
            </button>
          </div>

          {/* Conversational content scroll */}
          <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-black/40">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col max-w-[85%] ${
                  m.sender === "user" ? "ml-auto items-end" : m.sender === "system" ? "mx-auto text-center" : "mr-auto items-start"
                }`}
              >
                {m.sender === "system" ? (
                  <span className="text-[10px] text-gray-500 uppercase font-mono bg-white/5 px-2 py-0.5 rounded-md self-center">
                    {m.text}
                  </span>
                ) : (
                  <>
                    <div
                      className={`px-3 py-2.5 text-xs rounded-2xl leading-relaxed leading-6 transition-all duration-150 ${
                        m.sender === "user"
                          ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-semibold rounded-tr-none shadow-md"
                          : "bg-[#151522] text-white border border-white/5 rounded-tl-none whitespace-pre-line shadow-inner relative"
                      }`}
                    >
                      {m.text}

                      {/* Speaking highlight */}
                      {m.sender === "siri" && isSpeaking && m.id === messages[messages.length - 1]?.id && (
                        <div className="absolute -bottom-1 -right-1 bg-pink-500 h-2 w-2 rounded-full animate-ping" />
                      )}
                    </div>
                    
                    <span className="text-[8.5px] text-gray-500 font-medium px-1 mt-1 font-mono">
                      {m.timestamp}
                    </span>
                  </>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2.5 mr-auto bg-[#151522] py-2.5 px-3 border border-white/5 rounded-2xl shadow-xs text-xs text-cyan-300 font-medium max-w-[85%]">
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500"></span>
                </span>
                <span>Siri calculations processing...</span>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Animated Wave Form Indicator Visuals (Active during actions) */}
          {(isListening || isSpeaking || isLoading) && (
            <div className="px-3 bg-black/40 py-2 border-t border-white/5 flex items-center justify-center gap-1 animate-pulse">
              <span className="text-[8.5px] font-mono uppercase tracking-wider text-gray-400 mr-2">
                {isListening ? "Listening Voice" : isSpeaking ? "Voice Feed" : "Analyzing Code"}
              </span>
              <div className="flex items-end gap-0.5 h-4 select-none">
                <span className="w-[2px] bg-cyan-400 rounded animate-[pulse_0.4s_infinite_alternate]" style={{ height: "6px" }} />
                <span className="w-[2px] bg-purple-400 rounded animate-[pulse_0.6s_infinite_alternate]" style={{ height: "12px" }} />
                <span className="w-[2px] bg-pink-400 rounded animate-[pulse_0.3s_infinite_alternate]" style={{ height: "8px" }} />
                <span className="w-[2px] bg-cyan-400 rounded animate-[pulse_0.7s_infinite_alternate]" style={{ height: "14px" }} />
                <span className="w-[2px] bg-indigo-400 rounded animate-[pulse_0.5s_infinite_alternate]" style={{ height: "10px" }} />
              </div>
            </div>
          )}

          {/* suggestion Chips section */}
          <div className="px-3 py-2 bg-[#0d0d17] border-t border-white/5 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0 select-none">
            {selectedLang.suggestionChips.map((chip, i) => (
              <button
                key={i}
                onClick={() => handleUserQuery(chip)}
                className="text-[10.5px] bg-[#161626] border border-white/5 hover:border-cyan-500/30 text-gray-300 hover:text-white px-2.5 py-1 rounded-full whitespace-nowrap transition"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Bottom input area with Mic and Send keys */}
          <div className="p-2.5 border-t border-white/5 flex items-center gap-2 bg-[#0a0a0f] shrink-0">
            {/* Mic trigger key */}
            <button
              onClick={toggleListening}
              className={`p-2.5 rounded-xl transition flex items-center justify-center border shrink-0 relative ${
                isListening 
                  ? "bg-red-500 text-white border-transparent animate-pulse" 
                  : "bg-white/5 border-white/5 text-gray-400 hover:text-white hover:bg-[#151525]"
              }`}
              title={isListening ? "Stop listening voice" : "Siri speech recognition listening"}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {/* Ping glow */}
              {isListening && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-400 rounded-full animate-ping" />
              )}
            </button>

            {/* Input field */}
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleUserQuery(inputValue);
              }}
              placeholder={selectedLang.placeholder}
              className="flex-1 bg-[#12121c] text-white border border-white/5 px-3 py-2 text-xs rounded-xl focus:outline-none focus:border-cyan-400/50 placeholder-gray-500 font-medium"
            />

            {/* Speech Stop or Send code buttons */}
            {isSpeaking ? (
              <button
                onClick={stopSpeaking}
                className="p-2.5 bg-pink-600 hover:bg-pink-700 text-white border border-transparent rounded-xl transition shrink-0"
                title="Stop Siri Vocal output"
              >
                <VolumeX className="w-4 h-4 animate-bounce" />
              </button>
            ) : (
              <button
                onClick={() => handleUserQuery(inputValue)}
                disabled={!inputValue.trim() || isLoading}
                className="p-2.5 bg-gradient-to-r from-cyan-500 to-indigo-500 border border-transparent disabled:bg-white/5 disabled:text-gray-650 hover:from-cyan-600 hover:to-indigo-600 text-white rounded-xl transition shrink-0 flex items-center justify-center cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
