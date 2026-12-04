interface GoogleCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  accessToken?: string;
  tokenExpiry?: number;
}

let googleCredentials: GoogleCredentials | null = null;

export const setGoogleCredentials = (creds: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}) => {
  googleCredentials = { ...creds };
};

export const getGoogleCredentials = () => googleCredentials;

export const isGoogleConfigured = () => !!googleCredentials;

export const getAccessToken = async (): Promise<string> => {
  if (!googleCredentials) {
    throw new Error("Google API credentials not configured");
  }

  // Check if current token is still valid
  if (
    googleCredentials.accessToken &&
    googleCredentials.tokenExpiry &&
    Date.now() < googleCredentials.tokenExpiry
  ) {
    return googleCredentials.accessToken;
  }

  // Refresh the token
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: googleCredentials.clientId,
      client_secret: googleCredentials.clientSecret,
      refresh_token: googleCredentials.refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error_description || "Failed to refresh Google token");
  }

  const data = await response.json();
  googleCredentials.accessToken = data.access_token;
  googleCredentials.tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;

  return data.access_token;
};

export const clearGoogleCredentials = () => {
  googleCredentials = null;
};
