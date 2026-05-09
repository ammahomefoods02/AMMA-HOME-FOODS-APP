import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';

export default function Login() {
  const navigate = useNavigate();
  const { login, googleLogin } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const success = await login(email, password);

    if (success) {
      toast({ title: 'Welcome to Amma Home Foods! 🎉' });
      navigate('/home');
    } else {
      toast({
        title: 'Invalid credentials',
        description: 'Check your email and password',
        variant: 'destructive',
      });
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const result = await GoogleSignIn.signIn();

      const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: result.email,
          name: result.displayName,
        }),
      });

      if (!res.ok) throw new Error('Backend Google login failed');

      const data = await res.json();

      const loggedUser = {
  id: data.user.id,
  full_name: data.user.full_name,
  email: data.user.email,
  phone: data.user.phone || "",
  is_admin: data.user.is_admin,
  access_token: data.access_token,
};

localStorage.setItem(
  "amma-user",
  JSON.stringify({
    id: loggedUser.id,
    name: loggedUser.full_name,
    email: loggedUser.email,
    phone: loggedUser.phone,
    isAdmin: loggedUser.is_admin,
  })
);

localStorage.setItem("token", data.access_token);

googleLogin(loggedUser);

toast({ title: "Google Login Successful 🎉" });

setTimeout(() => {
  navigate("/home", { replace: true });
}, 100);

    } catch (err) {
      console.error(err);
      toast({
        title: 'Google Login Failed',
        variant: 'destructive',
      });
    }
  };

    return (
    <div className="min-h-screen bg-background">
      <div className="gradient-brand px-4 pt-3 pb-16 safe-top">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft size={22} style={{ color: 'hsl(40 100% 97%)' }} />
        </button>

        <div className="mt-8 text-center">
          <img src="/icon-192.png" alt="Amma Home Foods" className="w-16 h-16 rounded-2xl mx-auto" />
          <h1 className="text-2xl font-bold mt-4" style={{ color: 'hsl(40 100% 97%)' }}>Amma Home Foods</h1>
          <p className="text-sm mt-1" style={{ color: 'hsl(38 60% 80%)' }}>Login to your account</p>
        </div>
      </div>

      <div className="px-6 -mt-8">
        <form onSubmit={handleLogin} className="bg-card rounded-2xl p-6 shadow-lg border border-border space-y-4">
          <div>
            <label className="text-sm font-medium text-foreground">Email</label>
            <input
              type="email"
              className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-sm font-medium text-foreground">Password</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm pr-12"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground mt-0.5"
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="text-right">
            <Link to="/forgot-password" className="text-sm text-accent font-semibold">
              Forgot Password?
            </Link>
          </div>

          <button type="submit" className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl">
            Login
          </button>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full border border-border rounded-xl py-3 font-semibold bg-background text-foreground"
          >
            Continue with Google
          </button>

          <p className="text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="text-accent font-semibold">Sign Up</Link>
          </p>
        </form>
      </div>
    </div>
  );
}