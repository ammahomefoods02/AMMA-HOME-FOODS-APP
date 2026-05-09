import { useEffect, useState } from 'react';
import splashBg from '@/assets/splash-bg.jpg';

export default function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const [phase, setPhase] = useState<'logo' | 'fade'>('logo');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('fade'), 2200);
    const t2 = setTimeout(onFinish, 2800);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center transition-opacity duration-500 ${
        phase === 'fade' ? 'opacity-0' : 'opacity-100'
      }`}
      style={{ backgroundImage: `url(${splashBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />
      <div className="relative z-10 flex flex-col items-center">
        <img
          src="/icon-192.png"
          alt="Amma Home Foods"
          className="w-28 h-28 rounded-3xl animate-splash-logo animate-pulse-glow"
          width={112}
          height={112}
        />
        <h1 className="animate-splash-text mt-6 text-3xl font-bold tracking-wide" style={{ color: 'hsl(40 100% 95%)' }}>
          AMMA HOME FOODS
        </h1>
        <p className="animate-splash-text text-sm mt-2 font-medium" style={{ color: 'hsl(38 90% 70%)', animationDelay: '0.7s' }}>
          Authentic Homemade Pickles
        </p>
        <div className="animate-splash-text mt-8" style={{ animationDelay: '1s' }}>
          <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'hsl(38 90% 50%)', borderTopColor: 'transparent' }} />
        </div>
      </div>
    </div>
  );
}
