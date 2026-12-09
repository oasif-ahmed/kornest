import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Send,
  Image as ImageIcon,
  Smile,
  Paperclip,
  Mic,
  X,
  AtSign,
  Play,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface AttachmentPreview {
  file: File;
  previewUrl: string;
}

interface MessageInputProps {
  onSendMessage: (content: string, attachments?: File[]) => void;
  onTypingStart?: () => void;
  onTypingStop?: () => void;
  isLoading?: boolean;
  editingContent?: string;
  onCancelEdit?: () => void;
}

export function MessageInput({ onSendMessage, onTypingStart, onTypingStop, isLoading, editingContent, onCancelEdit }: MessageInputProps) {
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<AttachmentPreview[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Close emoji picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node)) {
        setShowEmojiPicker(false);
      }
    };
    if (showEmojiPicker) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showEmojiPicker]);

  // If editingContent changes, pre-fill the input
  useEffect(() => {
    if (editingContent !== undefined) {
      setMessage(editingContent);
    }
  }, [editingContent]);

  // Cleanup preview URLs when component unmounts or attachments change
  useEffect(() => {
    return () => {
      attachments.forEach((att) => URL.revokeObjectURL(att.previewUrl));
      if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
    };
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const file = new File([audioBlob], `voice-message-${Date.now()}.webm`, { type: "audio/webm" });
        const previewUrl = URL.createObjectURL(audioBlob);
        setAttachments(prev => [...prev, { file, previewUrl }]);
        
        // Stop all tracks in the stream
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      recordingIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Error accessing microphone:", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const stopTyping = useCallback(() => {
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingStop?.();
    }
  }, [onTypingStop]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage(e.target.value);

    // Typing indicator logic — refresh on every keystroke so receivers reset their idle timeout
    if (e.target.value.length > 0) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
      }
      onTypingStart?.();
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(stopTyping, 2000);
    } else {
      stopTyping();
    }
  };

  const handleSend = () => {
    if (message.trim() || attachments.length > 0) {
      // Stop typing on send
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      stopTyping();

      onSendMessage(
        message.trim(), 
        attachments.length > 0 ? attachments.map(a => a.file) : undefined
      );
      // Cleanup URLs before clearing
      attachments.forEach((att) => URL.revokeObjectURL(att.previewUrl));
      setMessage("");
      setAttachments([]);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === "Escape" && onCancelEdit) {
      onCancelEdit();
      setMessage("");
    }
  };

  const handleFileSelect = (type: "image" | "file") => {
    if (fileInputRef.current) {
      fileInputRef.current.accept =
        type === "image" ? "image/*,video/*" : "*/*";
      fileInputRef.current.dataset.type = type;
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newAttachments = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setAttachments((prev) => [...prev, ...newAttachments]);
    // Reset input so the same file can be picked again
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => {
      const removed = prev[index];
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const isEditing = editingContent !== undefined;

  return (
    <div className="space-y-3 border-t border-border/40 bg-muted/20 p-4">
      {/* Edit mode banner */}
      <AnimatePresence>
        {isEditing && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 text-sm"
          >
            <span className="font-medium text-primary">✏️ Editing message</span>
            <Button size="sm" variant="ghost" onClick={onCancelEdit} className="h-6 px-2 text-sm">
              Cancel (Esc)
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Attachments preview */}
      <AnimatePresence>
        {attachments.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex min-w-0 max-w-full flex-wrap gap-3 rounded-lg bg-muted/30 p-2"
          >
            {attachments.map((att, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="relative group"
              >
                {att.file.type.startsWith("image") ? (
                  <div className="relative size-20 overflow-hidden rounded-lg border-2 border-primary/30 shadow-md">
                    <img 
                      src={att.previewUrl} 
                      alt={att.file.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : att.file.type.startsWith("video") ? (
                  <div className="relative size-20 overflow-hidden rounded-lg border-2 border-primary/30 bg-foreground shadow-md">
                    <video 
                      src={att.previewUrl}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <Play size={24} className="text-white" />
                    </div>
                  </div>
                ) : att.file.type.startsWith("audio") ? (
                  <div className="relative flex h-12 w-48 items-center gap-2 rounded-lg border-2 border-primary/30 bg-card px-3 py-2 shadow-sm">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
                      <Mic size={14} className="text-primary" />
                    </div>
                    <div className="flex-1 truncate">
                      <p className="truncate text-[10px] font-medium">{att.file.name}</p>
                      <p className="text-[9px] text-muted-foreground">Voice Message</p>
                    </div>
                  </div>
                ) : (
                  <div className="relative flex size-20 flex-col items-center justify-center rounded-lg border-2 border-border/40 bg-card shadow-sm">
                    <Paperclip size={24} className="mb-1 text-muted-foreground" />
                    <span className="w-full truncate px-1 text-center text-[10px] text-muted-foreground">{att.file.name}</span>
                  </div>
                )}
                <button
                  onClick={() => removeAttachment(idx)}
                  title="Remove attachment"
                  aria-label="Remove attachment"
                  className="absolute -right-2 -top-2 z-10 rounded-lg border border-border/40 bg-card p-1 text-muted-foreground opacity-0 shadow-md transition-opacity hover:bg-destructive hover:text-destructive-foreground group-hover:opacity-100"
                >
                  <X size={10} />
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input area — min-w-0 so the text field shrinks when the row is narrow */}
      <div className="flex min-w-0 gap-2 items-center">
        {/* Attachment buttons — hidden during editing or recording */}
        {!isEditing && !isRecording && (
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => handleFileSelect("image")}
              disabled={isLoading}
              title="Attach image or video"
              className="text-muted-foreground hover:bg-primary/10 hover:text-primary"
            >
              <ImageIcon size={18} />
            </Button>

            <Button
              size="icon"
              variant="ghost"
              onClick={() => handleFileSelect("file")}
              disabled={isLoading}
              title="Attach file"
              className="text-muted-foreground hover:bg-primary/10 hover:text-primary"
            >
              <Paperclip size={18} />
            </Button>
          </div>
        )}

        {/* Message input or Recording indicator */}
        <div className="min-w-0 flex-1 relative">
          {isRecording ? (
            <div className="flex items-center gap-3 px-4 h-10 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 rounded-lg">
              <div className="flex items-center gap-2 flex-1">
                <div className="w-2 h-2 rounded-lg bg-rose-500 animate-pulse" />
                <span className="text-sm font-medium text-rose-600 dark:text-rose-400">Recording Voice...</span>
                <span className="text-sm text-rose-500 ml-2">{formatDuration(recordingDuration)}</span>
              </div>
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={stopRecording}
                className="text-rose-600 hover:bg-rose-100 h-7 text-sm font-bold"
              >
                Done
              </Button>
            </div>
          ) : (
            <>
              <Input
                value={message}
                onChange={handleChange}
                onKeyDown={handleKeyPress}
                placeholder={isEditing ? "Edit your message..." : "Type your message..."}
                disabled={isLoading}
                className="min-w-0 w-full rounded-lg border-border/40 bg-background pr-20 focus:border-primary focus:ring-primary"
                autoFocus={isEditing}
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={isLoading}
                  title="Mention someone"
                  className="size-7 text-muted-foreground hover:text-primary"
                >
                  <AtSign size={16} />
                </Button>
                <div className="relative" ref={emojiPickerRef}>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={isLoading}
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    title="Add emoji"
                    className={`size-7 ${showEmojiPicker ? "text-primary" : "text-muted-foreground"} hover:text-primary`}
                  >
                    <Smile size={16} />
                  </Button>
                  
                  <AnimatePresence>
                    {showEmojiPicker && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute bottom-10 right-0 z-50 flex w-56 flex-wrap gap-1.5 rounded-lg border border-border/40 bg-card p-2 shadow-2xl"
                      >
                        {["👍", "❤️", "😂", "😮", "😢", "🎉", "🔥", "👏", "✅", "❌", "💯", "🚀", "💡", "🤔", "👀", "✨"].map(emoji => (
                          <button
                            key={emoji}
                            onClick={() => {
                              setMessage(prev => prev + emoji);
                              setShowEmojiPicker(false);
                            }}
                            className="rounded p-1 text-xl transition-transform hover:scale-125 hover:bg-muted"
                          >
                            {emoji}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Voice & Send */}
        {/* {!isEditing && (
          <Button
            size="icon"
            variant="ghost"
            disabled={isLoading}
            onClick={isRecording ? stopRecording : startRecording}
            title={isRecording ? "Stop recording" : "Voice message"}
            className={isRecording 
              ? "bg-rose-500 text-white hover:bg-rose-600 shadow-lg shadow-rose-500/25" 
              : "text-muted-foreground hover:bg-primary/10 hover:text-primary"
            }
          >
            <Mic size={18} className={isRecording ? "animate-pulse" : ""} />
          </Button>
        )} */}

        <Button
          size="icon"
          onClick={handleSend}
          disabled={isLoading || isRecording || (!message.trim() && attachments.length === 0)}
          className="bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/95 disabled:opacity-50 disabled:shadow-none"
        >
          <Send size={18} />
        </Button>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
        title="Select files to attach"
        aria-label="Select files to attach"
        multiple
      />
    </div>
  );
}
