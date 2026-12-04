import { useState, useEffect, useCallback, useMemo } from "react";
import { authFetch } from "@/lib/api";

interface Profile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  bio: string;
  avatarUrl: string;
  timezone: string;
}

const defaultProfile: Profile = {
  firstName: "imtiaz",
  lastName: "Tamim",
  email: "imtiaz@jetixia.com",
  phone: "",
  bio: "",
  avatarUrl: "",
  timezone: "UTC",
};

// Create a simple event emitter for profile updates
const listeners = new Set<() => void>();

export function notifyProfileUpdate() {
  listeners.forEach((listener) => listener());
}

export function useProfile() {
  const [profile, setProfile] = useState<Profile>(() => {
    const cached = localStorage.getItem("profile");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        return {
          firstName: parsed.firstName || defaultProfile.firstName,
          lastName: parsed.lastName || defaultProfile.lastName,
          email: parsed.email || defaultProfile.email,
          phone: parsed.phone || defaultProfile.phone,
          bio: parsed.bio || defaultProfile.bio,
          avatarUrl: parsed.avatarUrl || defaultProfile.avatarUrl,
          timezone: parsed.timezone || defaultProfile.timezone,
        };
      } catch (e) {
        console.error("Failed to parse cached profile:", e);
      }
    }
    return defaultProfile;
  });

  const [isLoading, setIsLoading] = useState(false);

  const fetchProfile = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await authFetch("/api/auth/me");
      if (response.ok) {
        const data = await response.json();
        const updatedProfile: Profile = {
          firstName: data.firstName || defaultProfile.firstName,
          lastName: data.lastName || defaultProfile.lastName,
          email: data.email || defaultProfile.email,
          phone: data.phone || "",
          bio: data.bio || "",
          avatarUrl: data.avatarUrl || "",
          timezone: data.timezone || "UTC",
        };
        setProfile(updatedProfile);
        localStorage.setItem("profile", JSON.stringify(updatedProfile));

        // Auto-detect and save timezone if it's UTC
        if (updatedProfile.timezone === "UTC") {
          const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
          if (browserTimezone && browserTimezone !== "UTC") {
            console.log(`🌍 Auto-detecting and saving timezone: ${browserTimezone}`);
            authFetch("/api/auth/profile", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...updatedProfile, timezone: browserTimezone }),
            }).then(() => {
              setProfile(prev => ({ ...prev, timezone: browserTimezone }));
              localStorage.setItem("profile", JSON.stringify({ ...updatedProfile, timezone: browserTimezone }));
            });
          }
        }
      }
    } catch (error) {
      console.error("Failed to fetch profile:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadProfileFromStorage = useCallback(() => {
    const cached = localStorage.getItem("profile");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setProfile((prev) => ({
          ...prev,
          ...parsed,
        }));
      } catch (e) {
        console.error("Failed to parse cached profile:", e);
      }
    }
  }, []);

  useEffect(() => {
    // Subscribe to profile updates
    listeners.add(loadProfileFromStorage);

    // Also listen for storage events from other tabs
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "profile") {
        loadProfileFromStorage();
      }
    };
    window.addEventListener("storage", handleStorage);

    // Initial fetch from API to ensure fresh data
    fetchProfile();

    return () => {
      listeners.delete(loadProfileFromStorage);
      window.removeEventListener("storage", handleStorage);
    };
  }, [fetchProfile, loadProfileFromStorage]);

  const updateProfile = useCallback((updates: Partial<Profile>) => {
    setProfile(prev => {
      const newProfile = { ...prev, ...updates };
      localStorage.setItem("profile", JSON.stringify(newProfile));
      return newProfile;
    });
    notifyProfileUpdate();
  }, []);

  const initials = useMemo(() => {
    const first = profile.firstName?.[0] || "";
    const last = profile.lastName?.[0] || "";
    return (first + last).toUpperCase() || "U";
  }, [profile.firstName, profile.lastName]);

  const displayName = useMemo(() => {
    return `${profile.firstName} ${profile.lastName}`.trim();
  }, [profile.firstName, profile.lastName]);

  return { 
    profile, 
    updateProfile, 
    revalidate: fetchProfile, 
    isLoading,
    initials,
    displayName
  };
}
