import { createContext, useContext, useState, useCallback, ReactNode } from "react";

interface OnboardingContextValue {
  openWizard: () => void;
  isWizardOpen: boolean;
  setWizardOpen: (open: boolean) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | undefined>(undefined);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [isWizardOpen, setWizardOpen] = useState(false);

  const openWizard = useCallback(() => {
    setWizardOpen(true);
  }, []);

  return (
    <OnboardingContext.Provider value={{ openWizard, isWizardOpen, setWizardOpen }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboardingWizard() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error("useOnboardingWizard must be used within OnboardingProvider");
  }
  return ctx;
}
