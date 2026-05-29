/**
 * DriveLegal Web Speech API TTS helper.
 * Tracks spoken alerts to avoid repeating the exact same warning block.
 */

let spokenAlertsCache = new Set<string>();

export const voiceSynth = {
  /**
   * Speaks a message using the Web Speech Synthesis API
   * @param text The legal restriction alert text to announce
   * @param force If true, bypasses the duplicates suppression cache
   */
  speak(text: string, force = false) {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      console.warn("Speech Synthesis API not supported on this browser.");
      return;
    }

    // Check duplicate suppression
    const cacheKey = text.trim().toLowerCase();
    if (spokenAlertsCache.has(cacheKey) && !force) {
      // Already spoken recently
      return;
    }

    // Add to spoken set
    spokenAlertsCache.add(cacheKey);

    // Stop currently running voices to prevent irritating overlapping announcements
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0; 
    utterance.pitch = 1.0; 
    utterance.volume = 1.0;

    // Use default English voice but look for a high-quality Google voice if available
    const voices = window.speechSynthesis.getVoices();
    const indVoice = voices.find(v => v.lang.includes("IN") || v.name.includes("India") || v.name.includes("Google"));
    if (indVoice) {
      utterance.voice = indVoice;
    } else {
      const engVoice = voices.find(v => v.lang.startsWith("en"));
      if (engVoice) utterance.voice = engVoice;
    }

    window.speechSynthesis.speak(utterance);
  },

  /**
   * Stops all active voices instantly
   */
  stop() {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  },

  /**
   * Clears the spoken alerts cache to allow repeat notifications if location is re-visited
   */
  clearCache() {
    spokenAlertsCache.clear();
  }
};
