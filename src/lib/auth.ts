import { createClient } from '@/lib/supabase/server';
import type { User } from '@/lib/types';

export async function getSessionProfile(): Promise<{ user: User; authId: string } | null> {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) return null;

  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .single();
  if (!profile) return null;

  return { user: profile as User, authId: authUser.id };
}
