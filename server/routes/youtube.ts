import { RequestHandler } from "express";
import { 
  getAccessToken, 
  setGoogleCredentials, 
  isGoogleConfigured, 
  clearGoogleCredentials,
  getGoogleCredentials
} from "../services/googleAuth";

// YouTube not configured check helper
function checkConfig(res: any) {
  if (!isGoogleConfigured()) {
    res.status(400).json({ 
      success: false, 
      message: "Google API not configured. Please add your credentials in Settings." 
    });
    return false;
  }
  return true;
}

// Upload video to YouTube
export const uploadToYouTube: RequestHandler = async (req, res) => {
  try {
    if (!checkConfig(res)) return;

    // Get the video file from the request
    // In production, use multer or similar for file uploads
    const { title, description, privacy = "private" } = req.body;

    if (!req.file) {
      res.status(400).json({ success: false, message: "No video file provided" });
      return;
    }

    const accessToken = await getAccessToken();

    // Step 1: Initialize resumable upload
    const initResponse = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Upload-Content-Type": req.file.mimetype || "video/webm",
          "X-Upload-Content-Length": req.file.size.toString(),
        },
        body: JSON.stringify({
          snippet: {
            title: title || `Meeting Recording - ${new Date().toISOString()}`,
            description: description || "Recorded meeting from Dev Collab Hub",
            categoryId: "22", // People & Blogs
          },
          status: {
            privacyStatus: privacy,
            selfDeclaredMadeForKids: false,
          },
        }),
      }
    );

    if (!initResponse.ok) {
      const error = await initResponse.json();
      res.status(500).json({ 
        success: false, 
        message: error.error?.message || "Failed to initialize upload" 
      });
      return;
    }

    const uploadUrl = initResponse.headers.get("location");
    if (!uploadUrl) {
      res.status(500).json({ success: false, message: "No upload URL received" });
      return;
    }

    // Step 2: Upload the video
    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": req.file.mimetype || "video/webm",
        "Content-Length": req.file.size.toString(),
      },
      body: new Uint8Array(req.file.buffer),
    });

    if (!uploadResponse.ok) {
      const error = await uploadResponse.json();
      res.status(500).json({ 
        success: false, 
        message: error.error?.message || "Failed to upload video" 
      });
      return;
    }

    const videoData = await uploadResponse.json();

    res.json({
      success: true,
      videoId: videoData.id,
      videoUrl: `https://www.youtube.com/watch?v=${videoData.id}`,
      title: videoData.snippet?.title,
    });
  } catch (error: any) {
    console.error("YouTube upload error:", error);
    res.status(500).json({ 
      success: false, 
      message: error.message || "Upload failed" 
    });
  }
};

// Save YouTube credentials
export const saveYouTubeCredentials: RequestHandler = async (req, res) => {
  try {
    const { clientId, clientSecret, refreshToken } = req.body;

    if (!clientId || !clientSecret || !refreshToken) {
      res.status(400).json({ 
        success: false, 
        message: "Missing required credentials" 
      });
      return;
    }

    setGoogleCredentials({
      clientId,
      clientSecret,
      refreshToken,
    });

    // Test the credentials
    try {
      await getAccessToken();
      res.json({ success: true, message: "YouTube credentials saved and verified" });
    } catch (error: any) {
      clearGoogleCredentials();
      res.status(400).json({ 
        success: false, 
        message: `Invalid credentials: ${error.message}` 
      });
    }
  } catch (error: any) {
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to save credentials" 
    });
  }
};

// Get YouTube configuration status
export const getYouTubeStatus: RequestHandler = async (req, res) => {
  try {
    const isConfigured = isGoogleConfigured();
    let channelInfo = null;

    if (isConfigured) {
      try {
        const accessToken = await getAccessToken();
        
        // Fetch channel info
        const channelResponse = await fetch(
          "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );

        if (channelResponse.ok) {
          const data = await channelResponse.json();
          if (data.items && data.items.length > 0) {
            channelInfo = {
              id: data.items[0].id,
              title: data.items[0].snippet.title,
              thumbnail: data.items[0].snippet.thumbnails?.default?.url,
            };
          }
        }
      } catch (error) {
        // Token might be expired, but credentials are still saved
      }
    }

    res.json({
      success: true,
      isConfigured,
      channelInfo,
    });
  } catch (error: any) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

// Disconnect YouTube
export const disconnectYouTube: RequestHandler = async (req, res) => {
  clearGoogleCredentials();
  res.json({ success: true, message: "YouTube disconnected" });
};

// Get list of uploaded videos
export const getUploadedVideos: RequestHandler = async (req, res) => {
  try {
    if (!checkConfig(res)) return;

    const accessToken = await getAccessToken();

    const response = await fetch(
      "https://www.googleapis.com/youtube/v3/search?part=snippet&forMine=true&type=video&maxResults=20&order=date",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      const error = await response.json();
      res.status(500).json({ 
        success: false, 
        message: error.error?.message || "Failed to fetch videos" 
      });
      return;
    }

    const data = await response.json();
    const videos = data.items?.map((item: any) => ({
      id: item.id.videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      thumbnail: item.snippet.thumbnails?.medium?.url,
      publishedAt: item.snippet.publishedAt,
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
    })) || [];

    res.json({ success: true, videos });
  } catch (error: any) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};
