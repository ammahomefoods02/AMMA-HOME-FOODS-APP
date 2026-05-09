import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function VerifySignup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(600);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formatTime = () => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleVerify = async () => {
    if (otp.length !== 6) {
      toast({
        title: "Enter valid OTP",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);

      const verifyRes = await fetch(
        `${import.meta.env.VITE_API_URL}/auth/verify-signup-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            otp,
          }),
        }
      );

      const verifyData = await verifyRes.json();

      if (!verifyRes.ok) {
        throw new Error(verifyData.detail || "OTP verification failed");
      }

      const signupPassword = localStorage.getItem("signup-password");

      if (!signupPassword) {
        toast({
          title: "Verified successfully. Please login.",
        });
        navigate("/login");
        return;
      }

      const loginRes = await fetch(
        `${import.meta.env.VITE_API_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            password: signupPassword,
          }),
        }
      );

      const loginData = await loginRes.json();

      if (!loginRes.ok) {
        throw new Error(loginData.detail || "Auto login failed");
      }

      localStorage.setItem("amma-user", JSON.stringify(loginData.user));
      localStorage.setItem("token", loginData.access_token);
      localStorage.removeItem("signup-password");

      toast({
        title: "Account verified successfully 🎉",
      });

      navigate("/home");
    } catch (err) {
      toast({
        title:
          err instanceof Error
            ? err.message
            : "OTP verification failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="gradient-brand px-4 pt-3 pb-16 safe-top">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft
            size={22}
            style={{ color: "hsl(40 100% 97%)" }}
          />
        </button>

        <div className="mt-8 text-center">
          <h1
            className="text-2xl font-bold"
            style={{ color: "hsl(40 100% 97%)" }}
          >
            Verify OTP
          </h1>

          <p
            className="text-sm mt-2"
            style={{ color: "hsl(38 60% 80%)" }}
          >
            Enter the 6-digit OTP sent to
          </p>

          <p
            className="text-sm font-semibold mt-1"
            style={{ color: "hsl(40 100% 97%)" }}
          >
            {email}
          </p>
        </div>
      </div>

      <div className="px-6 -mt-8">
        <div className="bg-card rounded-2xl p-6 shadow-lg border border-border">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, ""))
            }
            placeholder="Enter OTP"
            className="w-full text-center tracking-[10px] text-2xl font-bold px-4 py-4 rounded-xl border border-border bg-background"
          />

          <p className="text-center text-sm text-muted-foreground mt-4">
            OTP expires in {formatTime()}
          </p>

          <button
            onClick={handleVerify}
            disabled={loading}
            className="w-full mt-6 gradient-golden text-accent-foreground font-bold py-3 rounded-xl"
          >
            {loading ? "Verifying..." : "Verify OTP"}
          </button>
        </div>
      </div>
    </div>
  );
}