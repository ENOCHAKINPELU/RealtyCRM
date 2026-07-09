import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F4F8FF] flex items-center justify-center p-6">
      <div className="text-center max-w-md">
        <div className="mb-6">
          <svg width="64" height="64" viewBox="0 0 120 120" className="mx-auto opacity-20">
            <defs>
              <linearGradient id="nfGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#0A1F3C"/>
                <stop offset="0.55" stopColor="#1E6FFF"/>
                <stop offset="1" stopColor="#00C8FF"/>
              </linearGradient>
            </defs>
            <rect x="4" y="4" width="112" height="112" rx="28" fill="url(#nfGrad)"/>
            <path d="M30 58 L60 34 L90 58" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
            <rect x="38" y="74" width="11" height="16" rx="5" fill="#fff"/>
            <rect x="54.5" y="66" width="11" height="24" rx="5" fill="#fff"/>
            <rect x="71" y="58" width="11" height="32" rx="5" fill="#fff"/>
          </svg>
        </div>
        <p className="text-6xl font-extrabold text-gray-200 mb-2">404</p>
        <h1 className="text-xl font-bold text-gray-800 mb-2">Page not found</h1>
        <p className="text-gray-500 text-sm mb-6">This page doesn't exist or you don't have access to it.</p>
        <Link href="/dashboard"
          className="inline-flex items-center gap-2 bg-[#1E6FFF] text-white font-semibold text-sm px-5 py-2.5 rounded-xl hover:bg-[#1558CC] transition-colors">
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
