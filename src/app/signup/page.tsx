'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Link from 'next/link';
import { Eye, EyeOff, Mail, Lock, User, Building2, ArrowLeft, Check } from 'lucide-react';

const STEPS = ['Company', 'Your account', 'Review'] as const;

export default function SignupPage() {
  const [step, setStep] = useState(0);
  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const supabase = createClient();

  function validateStep(current: number): string | null {
    if (current === 0 && !companyName.trim()) return 'Company name is required.';
    if (current === 1) {
      if (!name.trim()) return 'Your name is required.';
      if (!email.trim()) return 'Email is required.';
      if (password.length < 8) return 'Password must be at least 8 characters.';
      if (password !== confirmPassword) return 'Passwords do not match.';
    }
    return null;
  }

  function handleNext() {
    const validationError = validateStep(step);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setStep((s) => s + 1);
  }

  async function handleSubmit() {
    setLoading(true);
    setError('');

    const res = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyName, name, email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error || 'Failed to create your account');
      setLoading(false);
      return;
    }

    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      setError('Account created, but automatic sign-in failed — please log in.');
      setLoading(false);
      router.push('/login');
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
        <div className="flex flex-col items-center gap-4 mb-8">
          <svg width="64" height="64" viewBox="0 0 120 120">
            <defs>
              <linearGradient id="signupGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#0A1F3C"/>
                <stop offset="0.55" stopColor="#1E6FFF"/>
                <stop offset="1" stopColor="#00C8FF"/>
              </linearGradient>
            </defs>
            <rect x="4" y="4" width="112" height="112" rx="28" fill="url(#signupGrad)"/>
            <path d="M30 58 L60 34 L90 58" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
            <rect x="38" y="74" width="11" height="16" rx="5" fill="#fff"/>
            <rect x="54.5" y="66" width="11" height="24" rx="5" fill="#fff"/>
            <rect x="71" y="58" width="11" height="32" rx="5" fill="#fff"/>
          </svg>
          <h1 className="text-2xl font-extrabold tracking-tight text-center">
            <span className="text-white">Realty</span>
            <span className="text-[#00C8FF]">CRM</span>
          </h1>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {STEPS.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  i < step ? 'bg-emerald-500 text-white' : i === step ? 'bg-[#1E6FFF] text-white' : 'bg-white/10 text-white/40'
                }`}
              >
                {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </div>
              {i < STEPS.length - 1 && <div className={`w-8 h-0.5 ${i < step ? 'bg-emerald-500' : 'bg-white/10'}`} />}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-bold text-gray-900 mb-1">{STEPS[step]}</h2>
          <p className="text-sm text-gray-500 mb-6">
            {step === 0 && 'Tell us about your real estate business.'}
            {step === 1 && 'Create your administrator login.'}
            {step === 2 && 'Confirm your details, then create your workspace.'}
          </p>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {step === 0 && (
            <div className="space-y-4">
              <Input
                label="Company name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Sunrise Realty"
                required
                leftAddon={<Building2 className="w-4 h-4" />}
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <Input
                label="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tunde Bakare"
                required
                leftAddon={<User className="w-4 h-4" />}
              />
              <Input
                label="Email address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tunde@company.com"
                required
                leftAddon={<Mail className="w-4 h-4" />}
              />
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                required
                leftAddon={<Lock className="w-4 h-4" />}
                rightAddon={
                  <button type="button" onClick={() => setShowPassword((v) => !v)}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
              <Input
                label="Confirm password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                required
                leftAddon={<Lock className="w-4 h-4" />}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Company</span><span className="font-semibold text-gray-900">{companyName}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Admin name</span><span className="font-semibold text-gray-900">{name}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Email</span><span className="font-semibold text-gray-900">{email}</span></div>
              </div>
              <p className="text-xs text-gray-500">
                You'll get a 14-day free trial starting today. No card required.
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 mt-6">
            {step > 0 && (
              <Button variant="outline" onClick={() => { setError(''); setStep((s) => s - 1); }} leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Back
              </Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button className="flex-1" size="lg" onClick={handleNext}>Next</Button>
            ) : (
              <Button className="flex-1" size="lg" loading={loading} onClick={handleSubmit}>
                Create my workspace
              </Button>
            )}
          </div>
        </div>

        <p className="text-center text-white/40 text-sm mt-6">
          Already have an account? <Link href="/login" className="text-[#00C8FF] hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
