import { useState, useRef, useCallback, useEffect } from "react";

interface RemoteControlState {
  isControlling: boolean;
  isBeingControlled: boolean;
  controllerName: string | null;
  pendingRequest: {
    fromId: string;
    fromName: string;
  } | null;
}

interface CursorPosition {
  x: number;
  y: number;
  clicking: boolean;
}

interface ControlMessage {
  type: "cursor" | "click" | "scroll" | "keyboard" | "request" | "approve" | "deny" | "release";
  data?: any;
  from?: string;
  fromName?: string;
}

interface UseRemoteControlReturn {
  state: RemoteControlState;
  remoteCursor: CursorPosition | null;
  annotations: { x: number; y: number; id: string }[];
  
  // Controller actions (the one who wants control)
  requestControl: (targetUserId: string) => void;
  releaseControl: () => void;
  sendCursorPosition: (x: number, y: number, clicking?: boolean) => void;
  sendClick: (x: number, y: number, button?: number) => void;
  sendScroll: (deltaX: number, deltaY: number) => void;
  sendKeyboard: (key: string, type: "keydown" | "keyup") => void;
  
  // Controlled actions (the one sharing screen)
  approveControlRequest: () => void;
  denyControlRequest: () => void;
  
  // Annotation
  addAnnotation: (x: number, y: number) => void;
  clearAnnotations: () => void;
  
  // Connection
  initializeDataChannel: (peerConnection: RTCPeerConnection) => void;
  dataChannel: RTCDataChannel | null;
}

export function useRemoteControl(
  localUserId: string,
  localUserName: string,
  socket: any,
  roomId: string
): UseRemoteControlReturn {
  const [state, setState] = useState<RemoteControlState>({
    isControlling: false,
    isBeingControlled: false,
    controllerName: null,
    pendingRequest: null,
  });
  
  const [remoteCursor, setRemoteCursor] = useState<CursorPosition | null>(null);
  const [annotations, setAnnotations] = useState<{ x: number; y: number; id: string }[]>([]);
  
  const controlTargetRef = useRef<string | null>(null);

  // Send message through socket relay
  const sendMessage = useCallback((message: ControlMessage) => {
    if (socket && roomId) {
      socket.emit("remote-control:message", {
        roomId,
        targetUserId: controlTargetRef.current,
        message: {
          ...message,
          from: localUserId,
          fromName: localUserName,
        }
      });
    }
  }, [localUserId, localUserName, socket, roomId]);

  // Handle incoming messages
  const handleMessage = useCallback((message: any) => {
    try {
      console.log("🖱️ Remote control message received:", message.type);
      
      switch (message.type) {
        case "cursor":
          if (state.isBeingControlled) {
            setRemoteCursor({
              x: message.data.x,
              y: message.data.y,
              clicking: message.data.clicking || false,
            });
          }
          break;
          
        case "click":
          if (state.isBeingControlled) {
            // Add visual feedback for clicks
            addAnnotation(message.data.x, message.data.y);
            
            // Try to simulate click on element at position
            const element = document.elementFromPoint(
              message.data.x * window.innerWidth,
              message.data.y * window.innerHeight
            );
            if (element) {
              // Create mouse events
              const mousedownEvent = new MouseEvent("mousedown", {
                bubbles: true,
                cancelable: true,
                clientX: message.data.x * window.innerWidth,
                clientY: message.data.y * window.innerHeight,
              });
              const mouseupEvent = new MouseEvent("mouseup", {
                bubbles: true,
                cancelable: true,
                clientX: message.data.x * window.innerWidth,
                clientY: message.data.y * window.innerHeight,
              });
              const clickEvent = new MouseEvent("click", {
                bubbles: true,
                cancelable: true,
                clientX: message.data.x * window.innerWidth,
                clientY: message.data.y * window.innerHeight,
              });
              
              element.dispatchEvent(mousedownEvent);
              element.dispatchEvent(mouseupEvent);
              element.dispatchEvent(clickEvent);
              
              // Also try to focus if it's an interactive element
              if (element instanceof HTMLInputElement || 
                  element instanceof HTMLTextAreaElement || 
                  (element as HTMLElement).isContentEditable ||
                  element.tagName === "BUTTON") {
                (element as HTMLElement).focus();
              }
            }
          }
          break;
          
        case "scroll":
          if (state.isBeingControlled) {
            window.scrollBy(message.data.deltaX, message.data.deltaY);
          }
          break;
          
        case "keyboard":
          if (state.isBeingControlled) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement instanceof HTMLInputElement || 
                                activeElement instanceof HTMLTextAreaElement || 
                                (activeElement as HTMLElement).isContentEditable)) {
              
              if (message.data.type === "keydown") {
                // Handle special keys
                if (message.data.key === "Backspace") {
                  if (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement) {
                    const start = activeElement.selectionStart || 0;
                    const end = activeElement.selectionEnd || 0;
                    if (start !== end) {
                      activeElement.value = activeElement.value.slice(0, start) + activeElement.value.slice(end);
                      activeElement.setSelectionRange(start, start);
                    } else if (start > 0) {
                      activeElement.value = activeElement.value.slice(0, start - 1) + activeElement.value.slice(start);
                      activeElement.setSelectionRange(start - 1, start - 1);
                    }
                  }
                } else if (message.data.key === "Enter") {
                  // Simulate enter key if needed
                } else if (message.data.key.length === 1) {
                  if (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement) {
                    const start = activeElement.selectionStart || 0;
                    const end = activeElement.selectionEnd || 0;
                    activeElement.value = activeElement.value.slice(0, start) + message.data.key + activeElement.value.slice(end);
                    activeElement.setSelectionRange(start + 1, start + 1);
                  }
                }
              }
              
              const keyEvent = new KeyboardEvent(message.data.type, {
                key: message.data.key,
                bubbles: true,
                cancelable: true,
              });
              activeElement.dispatchEvent(keyEvent);
            }
          }
          break;
          
        case "request":
          setState(prev => ({
            ...prev,
            pendingRequest: {
              fromId: message.from!,
              fromName: message.fromName!,
            },
          }));
          break;
          
        case "approve":
          setState(prev => ({
            ...prev,
            isControlling: true,
            controllerName: null,
          }));
          break;
          
        case "deny":
          setState(prev => ({
            ...prev,
            isControlling: false,
            pendingRequest: null,
          }));
          controlTargetRef.current = null;
          break;
          
        case "release":
          setState(prev => ({
            ...prev,
            isBeingControlled: false,
            isControlling: false,
            controllerName: null,
          }));
          setRemoteCursor(null);
          controlTargetRef.current = null;
          break;
      }
    } catch (error) {
      console.error("Failed to process remote control message:", error);
    }
  }, [state.isBeingControlled, localUserId]);

  // Use useEffect to listen for socket events
  useEffect(() => {
    if (socket) {
      socket.on("remote-control:message", handleMessage);
      return () => {
        socket.off("remote-control:message", handleMessage);
      };
    }
  }, [socket, handleMessage]);

  // Request control from another user
  const requestControl = useCallback((targetUserId: string) => {
    console.log("🖱️ Requesting control of user:", targetUserId);
    controlTargetRef.current = targetUserId;
    sendMessage({
      type: "request",
    });
  }, [sendMessage]);

  // Release control
  const releaseControl = useCallback(() => {
    sendMessage({
      type: "release",
    });
    setState(prev => ({
      ...prev,
      isControlling: false,
      isBeingControlled: false,
    }));
    controlTargetRef.current = null;
    setRemoteCursor(null);
  }, [sendMessage]);

  // Send cursor position (normalized 0-1)
  const sendCursorPosition = useCallback((x: number, y: number, clicking = false) => {
    if (state.isControlling) {
      sendMessage({
        type: "cursor",
        data: { x, y, clicking },
      });
    }
  }, [state.isControlling, sendMessage]);

  // Send click event
  const sendClick = useCallback((x: number, y: number, button = 0) => {
    if (state.isControlling) {
      sendMessage({
        type: "click",
        data: { x, y, button },
      });
    }
  }, [state.isControlling, sendMessage]);

  // Send scroll event
  const sendScroll = useCallback((deltaX: number, deltaY: number) => {
    if (state.isControlling) {
      sendMessage({
        type: "scroll",
        data: { deltaX, deltaY },
      });
    }
  }, [state.isControlling, sendMessage]);

  // Send keyboard event
  const sendKeyboard = useCallback((key: string, type: "keydown" | "keyup") => {
    if (state.isControlling) {
      sendMessage({
        type: "keyboard",
        data: { key, type },
      });
    }
  }, [state.isControlling, sendMessage]);

  // Approve control request
  const approveControlRequest = useCallback(() => {
    if (state.pendingRequest) {
      // Set the target to the requester so approve message goes to them
      controlTargetRef.current = state.pendingRequest.fromId;
      sendMessage({
        type: "approve",
      });
      setState(prev => ({
        ...prev,
        isBeingControlled: true,
        controllerName: prev.pendingRequest?.fromName || null,
        pendingRequest: null,
      }));
    }
  }, [state.pendingRequest, sendMessage]);

  // Deny control request
  const denyControlRequest = useCallback(() => {
    if (state.pendingRequest) {
      controlTargetRef.current = state.pendingRequest.fromId;
      sendMessage({
        type: "deny",
      });
      setState(prev => ({
        ...prev,
        pendingRequest: null,
      }));
      controlTargetRef.current = null;
    }
  }, [state.pendingRequest, sendMessage]);

  // Add annotation marker
  const addAnnotation = useCallback((x: number, y: number) => {
    const id = `annotation-${Date.now()}`;
    setAnnotations(prev => [...prev, { x, y, id }]);
    
    // Auto-remove after 2 seconds
    setTimeout(() => {
      setAnnotations(prev => prev.filter(a => a.id !== id));
    }, 2000);
  }, []);

  // Clear all annotations
  const clearAnnotations = useCallback(() => {
    setAnnotations([]);
  }, []);

  return {
    state,
    remoteCursor,
    annotations,
    requestControl,
    releaseControl,
    sendCursorPosition,
    sendClick,
    sendScroll,
    sendKeyboard,
    approveControlRequest,
    denyControlRequest,
    addAnnotation,
    clearAnnotations,
    initializeDataChannel: () => {}, // No longer needed
    dataChannel: null,           // No longer needed
  };
}
