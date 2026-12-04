import { useEffect, useState, useRef } from "react";
import AgoraRTC, { 
  IAgoraRTCClient, 
  ICameraVideoTrack, 
  IMicrophoneAudioTrack,
  IAgoraRTCRemoteUser
} from "agora-rtc-sdk-ng";
import { 
  Mic, 
  MicOff, 
  Video as VideoIcon, 
  VideoOff, 
  PhoneOff, 
  ScreenShare,
  Users,
  Settings,
  Maximize2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";

interface AgoraRoomProps {
  roomName: string;
  onLeave: () => void;
}

export default function AgoraRoom({ roomName, onLeave }: AgoraRoomProps) {
  const { user } = useAuth();
  const [client, setClient] = useState<IAgoraRTCClient | null>(null);
  const [localTracks, setLocalTracks] = useState<[IMicrophoneAudioTrack, ICameraVideoTrack] | null>(null);
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isJoining, setIsJoining] = useState(true);
  
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const screenTrackRef = useRef<any>(null);
  const screenVideoRef = useRef<HTMLDivElement>(null);
  
  const localVideoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let agoraClient: IAgoraRTCClient;
    let tracks: [IMicrophoneAudioTrack, ICameraVideoTrack];

    const init = async () => {
      try {
        // 1. Fetch token from our backend
        const uid = Math.floor(Math.random() * 100000);
        const response = await fetch(`/api/agora/token?channelName=${roomName}&uid=${uid}`);
        const { token, appId } = await response.json();

        // 2. Initialize Agora Client
        agoraClient = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
        setClient(agoraClient);

        // 3. Set up event listeners
        agoraClient.on("user-published", async (user, mediaType) => {
          await agoraClient.subscribe(user, mediaType);
          if (mediaType === "video") {
            setRemoteUsers(prev => [...prev.filter(u => u.uid !== user.uid), user]);
          }
          if (mediaType === "audio") {
            user.audioTrack?.play();
          }
        });

        agoraClient.on("user-unpublished", (user) => {
          setRemoteUsers(prev => prev.filter(u => u.uid !== user.uid));
        });

        agoraClient.on("user-joined", (user) => {
          setRemoteUsers(prev => [...prev.filter(u => u.uid !== user.uid), user]);
        });

        agoraClient.on("user-left", (user) => {
          setRemoteUsers(prev => prev.filter(u => u.uid !== user.uid));
        });

        // 4. Join the channel
        await agoraClient.join(appId, roomName, token, uid);
        setRemoteUsers(agoraClient.remoteUsers);

        // 5. Create and publish local tracks
        tracks = await AgoraRTC.createMicrophoneAndCameraTracks();
        setLocalTracks(tracks);
        
        if (localVideoRef.current) {
          tracks[1].play(localVideoRef.current);
        }

        await agoraClient.publish(tracks);
        setIsJoining(false);
      } catch (error) {
        console.error("Agora Init Error:", error);
        onLeave();
      }
    };

    init();

    return () => {
      if (tracks) {
        tracks[0].stop();
        tracks[0].close();
        tracks[1].stop();
        tracks[1].close();
      }
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current.close();
      }
      if (agoraClient) {
        agoraClient.leave();
      }
    };
  }, [roomName]);

  const toggleMute = () => {
    if (localTracks) {
      localTracks[0].setEnabled(isMuted);
      setIsMuted(!isMuted);
    }
  };

  const toggleVideo = () => {
    if (localTracks) {
      localTracks[1].setEnabled(isVideoOff);
      setIsVideoOff(!isVideoOff);
    }
  };

  // Handle playing screen share track when container is available
  useEffect(() => {
    if (isScreenSharing && screenTrackRef.current && screenVideoRef.current) {
      screenTrackRef.current.play(screenVideoRef.current);
    }
  }, [isScreenSharing]);

  const handleScreenShare = async () => {
    if (!client) return;

    if (!isScreenSharing) {
      try {
        const track = await AgoraRTC.createScreenVideoTrack({
          encoderConfig: {
            width: 1920,
            height: 1080,
            frameRate: 30,
            bitrateMin: 2500,
            bitrateMax: 6000,
          },
          optimizationMode: "detail",
        });
        
        screenTrackRef.current = Array.isArray(track) ? track[0] : track;
        
        await client.unpublish(localTracks![1]);
        await client.publish(screenTrackRef.current);
        
        setIsScreenSharing(true);
        setIsVideoOff(true);

        screenTrackRef.current.on("track-ended", () => {
          stopScreenShare();
        });
      } catch (error) {
        console.error("Screen share error:", error);
      }
    } else {
      stopScreenShare();
    }
  };

  const stopScreenShare = async () => {
    if (screenTrackRef.current && client) {
      await client.unpublish(screenTrackRef.current);
      screenTrackRef.current.stop();
      screenTrackRef.current.close();
      screenTrackRef.current = null;
      
      await client.publish(localTracks![1]);
      setIsScreenSharing(false);
      setIsVideoOff(false);
    }
  };

  const handleLeave = async () => {
    if (localTracks) {
      localTracks[0].stop();
      localTracks[0].close();
      localTracks[1].stop();
      localTracks[1].close();
    }
    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current.close();
    }
    if (client) {
      await client.leave();
    }
    onLeave();
  };

  return (
    <div className="h-full w-full bg-background flex flex-col relative overflow-hidden">
      {/* Dynamic Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(6,182,212,0.1),transparent_40%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.1),transparent_40%)]" />

      {/* Header Info */}
      <div className="absolute top-6 left-6 z-20 flex items-center gap-4">
        <div className="bg-white/10 backdrop-blur-md border border-white/20 px-4 py-2 rounded-full flex items-center gap-3">
          <div className="w-2 h-2 bg-emerald-500 rounded-lg animate-pulse" />
          <span className="text-white font-medium tracking-wide uppercase">ROOM: {roomName}</span>
        </div>
        <div className="bg-white/10 backdrop-blur-md border border-white/20 px-4 py-2 rounded-full flex items-center gap-2 text-white/70">
          <Users size={16} />
          <span className="text-sm">{remoteUsers.length + 1} Participants</span>
        </div>
      </div>

      {/* Video Grid */}
      <div className="flex-1 p-6 flex items-center justify-center relative">
        <div className={cn(
          "grid gap-4 w-full h-full max-w-7xl mx-auto transition-all duration-500",
          isScreenSharing ? "grid-cols-4 grid-rows-4" : 
          remoteUsers.length === 0 ? "grid-cols-1 max-w-3xl aspect-video" : 
          remoteUsers.length === 1 ? "grid-cols-1 md:grid-cols-2" : 
          remoteUsers.length <= 3 ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3"
        )}>
          {/* Main Screen Share Area */}
          {isScreenSharing && (
            <div className="col-span-4 row-span-3 relative rounded-lg overflow-hidden border border-primary/30 bg-foreground shadow-2xl shadow-primary/10">
              <div ref={screenVideoRef} className="w-full h-full object-contain" />
              <div className="absolute top-4 left-4 bg-primary/20 backdrop-blur-md border border-primary/30 px-3 py-1 rounded-full text-primary text-sm font-bold uppercase tracking-widest">
                Sharing Screen
              </div>
            </div>
          )}

          {/* Local Video */}
          <div className={cn(
            "relative rounded-lg overflow-hidden border border-border/40 bg-foreground shadow-2xl group",
            isScreenSharing && "col-span-1 row-span-1"
          )}>
            <div ref={localVideoRef} className="w-full h-full object-cover" />
            {isVideoOff && (
              <div className="absolute inset-0 flex items-center justify-center bg-foreground">
                <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-primary to-primary flex items-center justify-center text-white text-xl font-bold shadow-xl">
                  {user?.firstName?.[0] || "U"}
                </div>
              </div>
            )}
            <div className="absolute bottom-4 left-4 bg-black/40 backdrop-blur-md px-3 py-1 rounded-full text-white text-[10px] font-medium flex items-center gap-2">
              You {isMuted && <MicOff size={12} className="text-red-500" />}
            </div>
          </div>

          {/* Remote Videos */}
          {remoteUsers.map((user) => (
            <div key={user.uid} className={cn(isScreenSharing && "col-span-1 row-span-1")}>
              <RemoteVideoPlayer user={user} isMini={isScreenSharing} />
            </div>
          ))}
        </div>
      </div>

      {/* Control Bar */}
      <div className="pb-8 z-20">
        <motion.div 
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="max-w-fit mx-auto bg-foreground/80 backdrop-blur-2xl border border-border/40 p-4 rounded-lg flex items-center gap-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        >
          <ControlButton 
            onClick={toggleMute} 
            active={!isMuted} 
            icon={isMuted ? <MicOff size={24} /> : <Mic size={24} />} 
            label="Mute"
            variant="danger"
          />
          <ControlButton 
            onClick={toggleVideo} 
            active={!isVideoOff} 
            icon={isVideoOff ? <VideoOff size={24} /> : <VideoIcon size={24} />} 
            label="Camera"
            variant="danger"
          />
          
          <div className="w-px h-10 bg-white/10 mx-2" />
          
          <ControlButton 
            onClick={handleScreenShare} 
            active={isScreenSharing} 
            icon={<ScreenShare size={24} />} 
            label={isScreenSharing ? "Stop" : "Share"}
          />
          <ControlButton 
            onClick={() => {}} 
            active={false} 
            icon={<Settings size={24} />} 
            label="Settings"
          />
          
          <button 
            onClick={handleLeave}
            className="w-14 h-14 bg-red-500 hover:bg-red-600 text-white rounded-lg flex items-center justify-center transition-all hover:scale-110 active:scale-95 shadow-lg shadow-red-500/30"
          >
            <PhoneOff size={24} />
          </button>
        </motion.div>
      </div>
      {/* Loading Overlay */}
      <AnimatePresence>
        {isJoining && (
          <motion.div 
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-background flex flex-col items-center justify-center gap-6"
          >
            <div className="relative">
              <div className="w-20 h-20 border-4 border-border/40 rounded-lg" />
              <div className="absolute top-0 left-0 w-20 h-20 border-4 border-t-primary rounded-full animate-spin" />
            </div>
            <p className="text-primary font-medium tracking-widest uppercase text-sm animate-pulse">
              Securing Connection...
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RemoteVideoPlayer({ user, isMini }: { user: IAgoraRTCRemoteUser, isMini?: boolean }) {
  const videoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (videoRef.current && user.videoTrack) {
      user.videoTrack.play(videoRef.current);
    }
  }, [user.videoTrack]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-border/40 bg-foreground shadow-2xl group transition-all duration-300 hover:scale-[1.02] w-full h-full">
      <div ref={videoRef} className="w-full h-full object-cover" />
      {!user.hasVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-card">
          <div className={cn(
            "rounded-lg bg-muted flex items-center justify-center text-white font-bold",
            isMini ? "w-12 h-12 text-lg" : "w-24 h-24 text-3xl"
          )}>
            {String(user.uid)[0]}
          </div>
        </div>
      )}
      <div className="absolute bottom-4 left-4 bg-black/40 backdrop-blur-md px-2 py-1 rounded-lg text-white text-[10px] font-medium flex items-center gap-2">
        User {user.uid} {!user.hasAudio && <MicOff size={12} className="text-red-500" />}
      </div>
    </div>
  );
}

function ControlButton({ 
  onClick, 
  active, 
  icon, 
  label,
  variant = "default"
}: { 
  onClick: () => void; 
  active: boolean; 
  icon: React.ReactNode; 
  label: string;
  variant?: "default" | "danger"
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 group">
      <button 
        onClick={onClick}
        className={cn(
          "w-14 h-14 rounded-lg flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95",
          active 
            ? "bg-white/10 text-white hover:bg-white/20 border border-border/40" 
            : "bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20"
        )}
      >
        {icon}
      </button>
      <span className="text-[10px] uppercase tracking-wider font-bold text-white/40 group-hover:text-white/70 transition-colors">
        {label}
      </span>
    </div>
  );
}
