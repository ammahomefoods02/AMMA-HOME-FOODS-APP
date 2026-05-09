import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Signup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

 const handleSignup = async (e: React.FormEvent) => {
  e.preventDefault();

  try {
    const res = await fetch(
      `${import.meta.env.VITE_API_URL}/auth/send-signup-otp`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: name,
          email,
          phone,
          password,
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.detail || "Signup failed");
    }

    toast({
      title: "OTP sent to your email 📩",
    });
    localStorage.setItem("signup-password", password);

    navigate("/verify-signup", {
      state: {
        email,
      },
    });
  } catch (err) {
  toast({
    title: err instanceof Error ? err.message : "Signup failed",
      variant: "destructive",
    });
  }
};

  return (
    <div className="min-h-screen bg-background">
      <div className="gradient-brand px-4 pt-3 pb-16 safe-top">
        <button onClick={() => navigate(-1)} className="p-1"><ArrowLeft size={22} style={{ color: 'hsl(40 100% 97%)' }} /></button>
        <div className="mt-6 text-center">
          <img src="/icon-192.png" alt="Amma Home Foods" className="w-16 h-16 rounded-2xl mx-auto" />
          <h1 className="text-2xl font-bold mt-4" style={{ color: 'hsl(40 100% 97%)' }}>Create Account</h1>
          <p className="text-sm mt-1" style={{ color: 'hsl(38 60% 80%)' }}>Amma Home Foods</p>
        </div>
      </div>

      <div className="px-6 -mt-8">
        <form onSubmit={handleSignup} className="bg-card rounded-2xl p-6 shadow-lg border border-border space-y-4">
          <div>
            <label className="text-sm font-medium text-foreground">Full Name</label>
            <input className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Email</label>
            <input type="email" className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm" placeholder="your@email.com" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Phone Number</label>
            <input type="tel" className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm" placeholder="+91 XXXXX XXXXX" value={phone} onChange={e => setPhone(e.target.value)} required />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Password</label>
            <div className="relative">
              <input type={showPw ? 'text' : 'password'} className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm pr-12" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground mt-0.5">
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <button type="submit" className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl active:scale-95 transition-transform">
            Create Account
          </button>
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="text-accent font-semibold">Login</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
