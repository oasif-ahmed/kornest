import { RequestHandler } from "express";
import { getAccessToken, isGoogleConfigured } from "../services/googleAuth";

// Google Drive not configured check helper
function checkConfig(res: any) {
  if (!isGoogleConfigured()) {
    console.log("Drive API: Google Credentials not configured.");
    res.status(400).json({ 
      success: false, 
      message: "Google Drive not configured. Please add your credentials in Settings." 
    });
    return false;
  }
  return true;
}

// Get image files from Google Drive
export const getDriveImages: RequestHandler = async (req, res) => {
  try {
    if (!checkConfig(res)) return;

    const accessToken = await getAccessToken();

    // Query for image files
    // mimeType contains 'image/'
    const query = encodeURIComponent("mimeType contains 'image/' and trashed = false");
    const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,mimeType,thumbnailLink,webContentLink,iconLink)&pageSize=30`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      res.status(500).json({ 
        success: false, 
        message: error.error?.message || "Failed to fetch files from Google Drive" 
      });
      return;
    }

    const data = await response.json();
    const files = data.files || [];

    res.json({
      success: true,
      files: files.map((file: any) => ({
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        thumbnail: file.thumbnailLink,
        url: file.webContentLink || `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ 
      success: false, 
      message: error.message || "Drive API error" 
    });
  }
};
