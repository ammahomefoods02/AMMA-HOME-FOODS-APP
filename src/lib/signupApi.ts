import { apiJson } from "@/lib/api";

export interface SignupDetails {
  name: string;
  email: string;
  phone: string;
  password: string;
}

function signupBody(details: SignupDetails) {
  return {
    name: details.name.trim(),
    email: details.email.trim(),
    phone: details.phone.trim(),
    password: details.password,
    marketing_opt_in: false,
  };
}

export function requestSignupOtp(details: SignupDetails) {
  return apiJson("/auth/signup/request-otp", {
    method: "POST",
    body: JSON.stringify(signupBody(details)),
  });
}

export function resendSignupOtp(details: SignupDetails) {
  return apiJson("/auth/signup/resend-otp", {
    method: "POST",
    body: JSON.stringify(signupBody(details)),
  });
}

export function verifySignupOtp(details: SignupDetails, otp: string) {
  return apiJson("/auth/signup/verify-otp", {
    method: "POST",
    body: JSON.stringify({ ...signupBody(details), otp }),
  });
}
