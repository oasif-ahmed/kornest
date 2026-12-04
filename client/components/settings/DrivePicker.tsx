import { useState, useEffect } from "react";
import { authFetch } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, HardDrive, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnail: string;
  url: string;
}

interface DrivePickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (imageUrl: string) => void;
}

export function DrivePicker({ isOpen, onClose, onSelect }: DrivePickerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchDriveImages = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await authFetch("/api/drive/images");
      let data;
      try {
        data = await response.json();
      } catch (e) {
        throw new Error("The server returned an invalid response. Please try again.");
      }

      if (response.ok && data.success) {
        setFiles(data.files);
        if (data.files.length === 0) {
          setError("No images found in your Google Drive.");
        }
      } else {
        if (response.status === 400) {
          setError("Google Drive is not configured. Please go to the Integrations tab in Settings to connect your account.");
        } else {
          setError(data.message || `Failed to fetch images (Error ${response.status})`);
        }
      }
    } catch (err: any) {
      setError(err.message || "An error occurred while connecting to Google Drive.");
      console.error("Drive picker error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDriveImages();
    }
  }, [isOpen]);

  const handleSelect = () => {
    const selectedFile = files.find((f) => f.id === selectedFileId);
    if (selectedFile) {
      onSelect(selectedFile.url);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="gap-0 overflow-hidden border-border/40 bg-card p-0 sm:max-w-[700px]">
        <DialogHeader className="border-b border-border/40 p-6">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <HardDrive size={18} />
            </div>
            Select from Google Drive
          </DialogTitle>
        </DialogHeader>

        <div className="p-6">
          {isLoading ? (
            <div className="flex h-[400px] flex-col items-center justify-center text-muted-foreground">
              <Loader2 className="mb-4 size-10 animate-spin text-primary" />
              <p className="animate-pulse">Accessing your Google Drive...</p>
            </div>
          ) : error ? (
            <div className="flex h-[400px] flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex size-16 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
                <AlertCircle size={32} />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-foreground">Something went wrong</h3>
              <p className="mb-6 max-w-xs text-muted-foreground">{error}</p>
              <Button onClick={fetchDriveImages} className="gap-2">
                <RefreshCw size={16} />
                Try Again
              </Button>
            </div>
          ) : (
            <ScrollArea className="h-[400px] pr-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {files.map((file) => (
                  <div
                    key={file.id}
                    onClick={() => setSelectedFileId(file.id)}
                    className={cn(
                      "group relative aspect-square cursor-pointer overflow-hidden rounded-lg border-2 transition-all",
                      selectedFileId === file.id
                        ? "border-primary shadow-lg ring-2 ring-primary/20"
                        : "border-border/40 hover:border-primary/40"
                    )}
                  >
                    {file.thumbnail ? (
                      <img
                        src={file.thumbnail.replace("s220", "s400")}
                        alt={file.name}
                        className="size-full object-cover transition-transform group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center bg-muted text-muted-foreground">
                        <HardDrive size={32} />
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                      <p className="truncate text-[10px] font-medium text-white">{file.name}</p>
                    </div>

                    {selectedFileId === file.id && (
                      <div className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg">
                        <CheckCircle2 size={16} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>

        <DialogFooter className="border-t border-border/40 bg-muted/30 p-6">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            disabled={!selectedFileId || isLoading}
            onClick={handleSelect}
            className="bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95"
          >
            Use this Photo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
