import { useState, useEffect, useCallback, useRef } from "react";

interface CaptionEntry {
  id: string;
  userId: string;
  userName: string;
  text: string;
  isFinal: boolean;
  timestamp: number;
}

export type SupportedLanguage = "en" | "bn" | "ar";

const LANGUAGE_CODES: Record<SupportedLanguage, string> = {
  en: "en-US",
  bn: "bn-BD",
  ar: "ar-SA",
};

export function useCaptions(
  roomId: string | undefined,
  userId: string,
  userName: string,
  socket: any,
  isAudioEnabled: boolean,
) {
  const [isEnabled, setIsEnabled] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState<SupportedLanguage>("en");
  const [captions, setCaptions] = useState<CaptionEntry[]>([]);

  const recognitionRef = useRef<any>(null);
  const socketRef = useRef(socket);

  // Keep socket ref up to date
  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  // Translation helper: always translate to target language (sl=auto detects Arabic, Bangla, English, etc.)
  const translateText = async (text: string, target: SupportedLanguage) => {
    if (!text.trim()) return text;
    try {
      const resp = await fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${target}&dt=t&q=${encodeURIComponent(text)}`,
      );
      if (!resp.ok) return text;
      const data = await resp.json();
      return data[0].map((x: any) => x[0]).join("");
    } catch (e) {
      console.error("Translation error:", e);
      return text;
    }
  };

  // Handle incoming captions
  useEffect(() => {
    if (!socket || !isEnabled) return;

    const handleCaptionReceived = async ({
      userId: senderId,
      userName: senderName,
      text,
      isFinal,
    }: any) => {
      if (senderId === userId) return; // Don't process our own (already handled)

      // Always translate to selected caption language (e.g. Arabic/Bangla → English when English selected)
      const displayedText = await translateText(text, targetLanguage);

      setCaptions((prev) => {
        const id = `${senderId}-current`;
        const existing = prev.find((c) => c.id === id);

        const newEntry: CaptionEntry = {
          id,
          userId: senderId,
          userName: senderName,
          text: displayedText,
          isFinal,
          timestamp: Date.now(),
        };

        if (existing) {
          return prev.map((c) => (c.id === id ? newEntry : c));
        } else {
          return [...prev, newEntry];
        }
      });
    };

    socket.on("caption-received", handleCaptionReceived);
    return () => {
      socket.off("caption-received", handleCaptionReceived);
    };
  }, [socket, isEnabled, targetLanguage, userId]);

  // Handle local STT
  useEffect(() => {
    if (!isEnabled || !isAudioEnabled) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      setCaptions((prev) => prev.filter((c) => c.userId !== userId));
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.error("Speech Recognition not supported");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = LANGUAGE_CODES[targetLanguage];

    recognition.onresult = async (event: any) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      const originalText = finalTranscript || interimTranscript;
      if (!originalText) return;

      const isFinal = !!finalTranscript;

      // Always translate to selected caption language (e.g. you speak Arabic/Bangla → show in English when English selected)
      const displayedText = await translateText(originalText, targetLanguage);

      // Update local UI
      setCaptions((prev) => {
        const id = `${userId}-current`;
        const existing = prev.find((c) => c.id === id);
        const newEntry: CaptionEntry = {
          id,
          userId,
          userName: "You",
          text: displayedText,
          isFinal,
          timestamp: Date.now(),
        };

        if (existing) {
          return prev.map((c) => (c.id === id ? newEntry : c));
        } else {
          return [...prev, newEntry];
        }
      });

      // Broadcast the ORIGINAL (untranslated) text to others
      if (socketRef.current && roomId) {
        socketRef.current.emit("caption-text", {
          roomId,
          userId,
          userName,
          text: originalText,
          isFinal,
        });
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      if (event.error === "no-speech") return;
    };

    recognition.onend = () => {
      if (isEnabled && isAudioEnabled) {
        recognition.start();
      }
    };

    recognitionRef.current = recognition;
    recognition.start();

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, [isEnabled, isAudioEnabled, roomId, userId, userName, targetLanguage]);

  // Auto-cleanup stale captions
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setCaptions((prev) =>
        prev.filter((c) => {
          // Keep final captions for 5 seconds, interim for 2 seconds
          const timeout = c.isFinal ? 5000 : 2000;
          return now - c.timestamp < timeout;
        }),
      );
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleCaptions = useCallback(() => {
    setIsEnabled((prev) => !prev);
  }, []);

  return {
    isEnabled,
    targetLanguage,
    setTargetLanguage,
    toggleCaptions,
    captions,
  };
}
