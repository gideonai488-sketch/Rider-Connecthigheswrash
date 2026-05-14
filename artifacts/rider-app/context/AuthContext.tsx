import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Session, User } from '@supabase/supabase-js';
import { Profile, Rider, RiderDocument, RiderPayoutAccount } from '@/types';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  rider: Rider | null;
  riderDocuments: RiderDocument[];
  payoutAccounts: RiderPayoutAccount[];
  isLoading: boolean;
  isReadyToWork: boolean;
  canGoOnline: boolean;
  refreshRider: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rider, setRider] = useState<Rider | null>(null);
  const [riderDocuments, setRiderDocuments] = useState<RiderDocument[]>([]);
  const [payoutAccounts, setPayoutAccounts] = useState<RiderPayoutAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchRiderData = async (userId: string) => {
    try {
      const [profileRes, riderRes, docsRes, accountsRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        supabase.from('riders').select('*').eq('id', userId).single(),
        supabase.from('rider_documents').select('*').eq('rider_id', userId),
        supabase.from('rider_payout_accounts').select('*').eq('rider_id', userId),
      ]);

      if (profileRes.data) setProfile(profileRes.data);
      if (riderRes.data) setRider(riderRes.data);
      if (docsRes.data) setRiderDocuments(docsRes.data);
      if (accountsRes.data) setPayoutAccounts(accountsRes.data);
    } catch (error) {
      console.error('Error fetching rider data:', error);
    }
  };

  const initSession = async () => {
    setIsLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    setSession(session);
    setUser(session?.user ?? null);
    if (session?.user) {
      await fetchRiderData(session.user.id);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    initSession();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchRiderData(session.user.id);
      } else {
        setProfile(null);
        setRider(null);
        setRiderDocuments([]);
        setPayoutAccounts([]);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const refreshRider = async () => {
    if (user) {
      await fetchRiderData(user.id);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const hasApprovedDocs = ['license', 'id', 'vehicle'].every((kind) => {
    const doc = riderDocuments.find(d => d.kind === kind);
    return doc && doc.status === 'approved';
  });

  // Navigation gate: just needs a rider row (docs are optional)
  const isReadyToWork = !!rider;

  // Stricter check used only for the "Go Online" toggle
  const canGoOnline = !!(rider && hasApprovedDocs && payoutAccounts.length > 0);

  return (
    <AuthContext.Provider value={{ session, user, profile, rider, riderDocuments, payoutAccounts, isLoading, isReadyToWork, canGoOnline, refreshRider, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
