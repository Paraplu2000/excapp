import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { registerForPushNotificationsAsync } from '../lib/notifications';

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
  photo_url?: string;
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
  photo_url?: string;
};

export type AnyProfile = FreelancerProfile | CareProfile;

type DbProfile = {
  id: string;
  email: string | null;
  name: string | null;
  user_type: string | null;
};

type AuthContextType = {
  session: Session | null;
  user: User | null;
  dbProfile: DbProfile | null;
  loading: boolean;
  professionalId: string | null;
  // legacy fields kept for profile screen compatibility
  profile: AnyProfile | null;
  userType: string | null;
  updateProfile: (data: AnyProfile) => void;
  logout: () => void;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  completeOnboarding: (userType: string, data: AnyProfile) => Promise<{ error: string | null }>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  dbProfile: null,
  loading: true,
  professionalId: null,
  profile: null,
  userType: null,
  updateProfile: () => {},
  logout: () => {},
  signUp: async () => ({ error: null }),
  signIn: async () => ({ error: null }),
  signOut: async () => {},
  completeOnboarding: async () => ({ error: null }),
});

const ROLE_LABELS: Record<string, string> = {
  groom: 'Groom',
  rider: 'Rider',
  driver: 'Driver (C+E)',
  other: 'Freelancer',
  physio: 'Physiotherapist',
  osteopath: 'Osteopath',
  farrier: 'Farrier',
  dentist: 'Equine Dentist',
  vet: 'Equine Vet',
};

const INVERSE_ROLE_LABELS: Record<string, string> = {
  'Groom': 'groom',
  'Rider': 'rider',
  'Driver (C+E)': 'driver',
  'Freelancer': 'other',
  'Multiple / Other': 'other',
  'Physiotherapist': 'physio',
  'Osteopath': 'osteopath',
  'Farrier': 'farrier',
  'Equine Dentist': 'dentist',
  'Equine Vet': 'vet',
};

const CATEGORIES: Record<string, string> = {
  groom: 'Grooms',
  rider: 'Riders',
  driver: 'Drivers',
  other: 'Freelancers',
  physio: 'Physios',
  osteopath: 'Physios',
  farrier: 'Farriers',
  dentist: 'Physios',
  vet: 'Physios',
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [dbProfile, setDbProfile] = useState<DbProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [professionalId, setProfessionalId] = useState<string | null>(null);
  const [profile, setProfile] = useState<AnyProfile | null>(null);
  const [userType, setUserType] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        loadProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) {
        setDbProfile(null);
        setProfile(null);
        setUserType(null);
        setProfessionalId(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function loadProfile(userId: string) {
    const { data: profileData } = await supabase
      .from('profiles')
      .select('id, email, name, user_type')
      .eq('id', userId)
      .single();
    setDbProfile(profileData ?? null);

    if (profileData?.user_type) {
      const { data: profData } = await supabase
        .from('professionals')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (profData) {
        const ut = profileData.user_type;
        setProfessionalId(profData.id);
        setUserType(ut);
        if (ut === 'freelancer') {
          setProfile({
            role: INVERSE_ROLE_LABELS[profData.role] ?? profData.role ?? '',
            name: profData.name ?? '',
            location: profData.location ?? '',
            bio: profData.bio ?? '',
            experienceLevel: profData.experience_level ?? '',
            specialisms: profData.specialisms ?? [],
            licences: profData.licences ?? [],
            languages: profData.languages ?? [],
            availability: profData.availability ?? '',
            dayRate: profData.day_rate ?? '',
            photo_url: profData.photo_url ?? undefined,
          } as FreelancerProfile);
        } else {
          setProfile({
            discipline: INVERSE_ROLE_LABELS[profData.role] ?? profData.role ?? '',
            name: profData.name ?? '',
            location: profData.location ?? '',
            bio: profData.bio ?? '',
            qualifications: profData.qualifications ?? [],
            services: profData.services ?? [],
            memberships: profData.memberships ?? [],
            practiceType: profData.practice_type ?? '',
            coverageArea: profData.coverage_area ?? '',
            routeBased: profData.route_based ?? false,
            sessionRate: profData.session_rate ?? '',
            availability: profData.availability ?? '',
            photo_url: profData.photo_url ?? undefined,
          } as CareProfile);
        }
      }
    }

    setLoading(false);
    registerForPushNotificationsAsync(userId);
  }

  async function signUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (!error && data.session) {
      setSession(data.session);
    }
    return { error: error?.message ?? null };
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) await loadProfile(session.user.id);
    }
    return { error: error?.message ?? null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setDbProfile(null);
    setProfile(null);
    setUserType(null);
    setProfessionalId(null);
  }

  function logout() {
    signOut();
  }

  function updateProfile(data: AnyProfile) {
    setProfile(data);
  }

  async function completeOnboarding(type: string, data: AnyProfile) {
    // Try state first, fall back to fresh getSession call
    let user = session?.user;
    if (!user) {
      const { data: { session: fresh } } = await supabase.auth.getSession();
      user = fresh?.user;
    }
    if (!user) return { error: 'Not logged in — please sign in and try again' };

    const name = (data as any).name as string;

    const { error: profileError } = await supabase.from('profiles').upsert({
      id: user.id,
      email: user.email,
      name,
      user_type: type,
    });
    if (profileError) return { error: profileError.message };

    let professionalRow: Record<string, unknown>;

    if (type === 'freelancer') {
      const d = data as FreelancerProfile;
      professionalRow = {
        user_id: user.id,
        name: d.name,
        role: ROLE_LABELS[d.role] ?? d.role,
        category: CATEGORIES[d.role] ?? 'Freelancers',
        location: d.location,
        bio: d.bio,
        availability: d.availability,
        day_rate: d.dayRate,
        experience_level: d.experienceLevel,
        specialisms: d.specialisms,
        licences: d.licences,
        languages: d.languages,
      };
    } else {
      const d = data as CareProfile;
      professionalRow = {
        user_id: user.id,
        name: d.name,
        role: ROLE_LABELS[d.discipline] ?? d.discipline,
        category: CATEGORIES[d.discipline] ?? 'Physios',
        location: d.location,
        bio: d.bio,
        availability: d.availability,
        session_rate: d.sessionRate,
        qualifications: d.qualifications,
        services: d.services,
        memberships: d.memberships,
        practice_type: d.practiceType,
        coverage_area: d.coverageArea,
        route_based: d.routeBased,
      };
    }

    const { error: profError } = await supabase.from('professionals').insert(professionalRow);
    if (profError) return { error: profError.message };

    setDbProfile({ id: user.id, email: user.email ?? null, name, user_type: type });
    setProfile(data);
    setUserType(type);
    return { error: null };
  }

  return (
    <AuthContext.Provider value={{
      session,
      user: session?.user ?? null,
      dbProfile,
      loading,
      professionalId,
      profile,
      userType,
      updateProfile,
      logout,
      signUp,
      signIn,
      signOut,
      completeOnboarding,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
