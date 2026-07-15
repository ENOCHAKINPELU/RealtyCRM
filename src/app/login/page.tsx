'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Eye, EyeOff, Mail, Lock } from 'lucide-react';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const supabase = createClient();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    router.push('/dashboard');
    router.refresh();
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background: '#060D1C',
        backgroundImage: 'radial-gradient(1200px 600px at 80% -10%, rgba(30,111,255,0.16), transparent 60%), radial-gradient(900px 500px at -10% 10%, rgba(0,200,255,0.10), transparent 55%)',
      }}
    >
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center gap-4 mb-8">
          <svg width="64" height="64" viewBox="0 0 120 120">
            <defs>
              <linearGradient id="loginGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#0A1F3C"/>
                <stop offset="0.55" stopColor="#1E6FFF"/>
                <stop offset="1" stopColor="#00C8FF"/>
              </linearGradient>
            </defs>
            <rect x="4" y="4" width="112" height="112" rx="28" fill="url(#loginGrad)"/>
            <path d="M30 58 L60 34 L90 58" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
            <rect x="38" y="74" width="11" height="16" rx="5" fill="#fff"/>
            <rect x="54.5" y="66" width="11" height="24" rx="5" fill="#fff"/>
            <rect x="71" y="58" width="11" height="32" rx="5" fill="#fff"/>
          </svg>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-center">
              <span className="text-white">Realty</span>
              <span className="text-[#00C8FF]">CRM</span>
            </h1>
            <p className="text-sm text-white/50 text-center mt-1 font-mono tracking-widest uppercase text-xs">
              Real Estate CRM Platform
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-bold text-gray-900 mb-1">Welcome back</h2>
          <p className="text-sm text-gray-500 mb-6">Sign in to your account to continue.</p>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
              leftAddon={<Mail className="w-4 h-4" />}
            />
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              leftAddon={<Lock className="w-4 h-4" />}
              rightAddon={
                <button type="button" onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Sign in
            </Button>
          </form>
        </div>

        <p className="text-center text-white/40 text-sm mt-6">
          New here? <Link href="/signup" className="text-[#00C8FF] hover:underline">Create your workspace</Link>
        </p>
        <p className="text-center text-white/30 text-xs mt-4 font-mono tracking-wider">
          RealtyCRM v1.0 · Capture Every Lead. Close More Property Sales.
        </p>
      </div>
    </div>
  );
}
