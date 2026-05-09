import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function ForgotPassword() {
  const navigate = useNavigate();

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const otp = otpDigits.join("");

  useEffect(() => {
    if (!otpSent || seconds <= 0) return;

    const timer = setInterval(() => {
      setSeconds((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [otpSent, seconds]);

  const formatTime = () => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);

    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const sendOtp = async () => {
    const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/forgot-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email }),
    });

    if (res.ok) {
      alert("OTP sent to your email");
      setOtpSent(true);
      setOtpDigits(["", "", "", "", "", ""]);
      setSeconds(600);
    } else {
      alert("Email not found");
    }
  };

  const resetPassword = async () => {
    if (newPassword !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/reset-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        otp,
        new_password: newPassword,
      }),
    });

    if (res.ok) {
      alert("Password reset successful");
      navigate("/login");
    } else {
      alert("Invalid or expired OTP");
    }
  };

  const canReset =
    otp.length === 6 &&
    newPassword.length >= 6 &&
    confirmPassword.length >= 6 &&
    newPassword === confirmPassword;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-green-50 flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md bg-white rounded-[28px] shadow-2xl border border-orange-100 p-6">
        <div className="flex justify-end">
          <div className="flex items-center gap-2 text-xs text-green-700 font-semibold">
            <ShieldCheck size={22} className="text-yellow-600" />
            Secure Verification
          </div>
        </div>

        <div className="text-center mt-2">
          <img
            src="/icon-192.png"
            alt="Amma Home Foods"
            className="w-16 h-16 rounded-2xl mx-auto"
          />

          <h1 className="text-3xl font-extrabold mt-3">
            <span className="text-orange-600">Amma</span>
            <br />
            <span className="text-green-700">Home Foods</span>
          </h1>

          <p className="text-sm text-muted-foreground mt-1">
            Taste Like Home
          </p>
        </div>

        <div className="text-center mt-8">
          <h2 className="text-2xl font-extrabold text-foreground">
            Reset Your Password
          </h2>

          <p className="text-sm text-muted-foreground mt-2 leading-6">
            Enter the 6-digit verification code sent to your email and set a new password.
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-yellow-200 bg-yellow-50/40 px-4 py-3 flex items-center gap-3">
          <Mail size={22} className="text-green-700" />

          <input
            type="email"
            placeholder="Enter your email"
            className="flex-1 bg-transparent outline-none text-sm font-semibold"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={otpSent}
          />

          {otpSent && (
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setSeconds(0);
              }}
              className="text-green-700 text-sm font-bold"
            >
              Change
            </button>
          )}
        </div>

        {!otpSent && (
          <button
            onClick={sendOtp}
            disabled={!email.trim()}
            className="w-full mt-5 bg-gradient-to-r from-orange-500 to-green-700 text-white font-bold py-4 rounded-xl disabled:opacity-50 shadow-lg"
          >
            Send OTP
          </button>
        )}

        {otpSent && (
          <>
            <div className="mt-7">
              <p className="text-sm font-semibold mb-3">
                Enter 6-digit OTP
              </p>

              <div className="grid grid-cols-6 gap-2">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) =>
                      handleOtpChange(index, e.target.value)
                    }
                    onKeyDown={(e) =>
                      handleOtpKeyDown(index, e)
                    }
                    className="h-14 rounded-xl border border-border bg-background text-center text-xl font-bold focus:border-green-600 focus:ring-2 focus:ring-green-100 outline-none"
                  />
                ))}
              </div>

              <p className="text-center text-sm text-muted-foreground mt-4">
                OTP expires in{" "}
                <span className="text-orange-600 font-bold">
                  {formatTime()}
                </span>
              </p>

              <button
                type="button"
                onClick={sendOtp}
                disabled={seconds > 0}
                className="w-full mt-4 rounded-xl bg-muted py-3 text-sm font-bold text-muted-foreground disabled:opacity-70"
              >
                {seconds > 0
                  ? `Resend OTP in ${formatTime()}`
                  : "Resend OTP"}
              </button>
            </div>

            <div className="mt-6 border-t border-border pt-5 space-y-4">
              <div>
                <label className="text-sm font-semibold">
                  New Password
                </label>

                <div className="relative mt-2">
                  <Lock
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type={showPw ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full pl-10 pr-12 py-3 rounded-xl border border-border bg-background"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold">
                  Confirm New Password
                </label>

                <div className="relative mt-2">
                  <Lock
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type={showConfirmPw ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full pl-10 pr-12 py-3 rounded-xl border border-border bg-background"
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirmPw(!showConfirmPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showConfirmPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                onClick={resetPassword}
                disabled={!canReset}
                className="w-full bg-gradient-to-r from-orange-500 to-green-700 text-white font-bold py-4 rounded-xl disabled:opacity-50 shadow-lg"
              >
                Reset Password →
              </button>

              <p className="text-center text-sm text-muted-foreground">
                Remember your password?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="text-green-700 font-bold"
                >
                  Back to Login
                </button>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}