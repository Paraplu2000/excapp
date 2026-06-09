import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export type FreelancerProfile = {
  role: string;
  name: string;
  location: string;
  bio: string;
  experienceLevel: string;
  specialisms: string[];
  licences: string[];
  languages: string[];
  availability: string;
  dayRate: string;
};

export type CareProfile = {
  discipline: string;
  name: string;
  location: string;
  bio: string;
  qualifications: string[];
  services: string[];
  memberships: string[];
  practiceType: string;
  coverageArea: string;
  routeBased: boolean;
  sessionRate: string;
  availability: string;
};

export type AnyProfile = FreelancerProfile | CareProfile;

type AuthContextType = {
  onboarded: boolean;
  userType: string | null;
  profile: AnyProfile | null;
  completeOnboarding: (userType: string, data: AnyProfile) => void;
};

const AuthContext = createContext<AuthContextType>({
  onboarded: false,
  userType: null,
  profile: null,
  completeOnboarding: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [onboarded, setOnboarded] = useState(false);
  const [userType, setUserType] = useState<string | null>(null);
  const [profile, setProfile] = useState<AnyProfile | null>(null);

  function completeOnboarding(type: string, data: AnyProfile) {
    setUserType(type);
    setProfile(data);
    setOnboarded(true);
  }

  return (
    <AuthContext.Provider value={{ onboarded, userType, profile, completeOnboarding }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
