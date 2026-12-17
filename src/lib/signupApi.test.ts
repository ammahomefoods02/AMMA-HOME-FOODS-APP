import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiJson } from "@/lib/api";
import {
  requestSignupOtp,
  resendSignupOtp,
  verifySignupOtp,
} from "@/lib/signupApi";

vi.mock("@/lib/api", () => ({ apiJson: vi.fn() }));

const details = {
  name: "Test Customer",
  email: "test@example.com",
  phone: "9876543210",
  password: "safe-password-123",
};

describe("signup API contract", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requests an OTP using the production website API contract", async () => {
    await requestSignupOtp(details);
    expect(apiJson).toHaveBeenCalledWith("/auth/signup/request-otp", {
      method: "POST",
      body: JSON.stringify({
        name: details.name,
        email: details.email,
        phone: details.phone,
        password: details.password,
        marketing_opt_in: false,
      }),
    });
  });

  it("resends an OTP through the existing resend endpoint", async () => {
    await resendSignupOtp(details);
    expect(apiJson).toHaveBeenCalledWith("/auth/signup/resend-otp", {
      method: "POST",
      body: JSON.stringify({
        name: details.name,
        email: details.email,
        phone: details.phone,
        password: details.password,
        marketing_opt_in: false,
      }),
    });
  });

  it("verifies OTP with all fields required by the production API", async () => {
    await verifySignupOtp(details, "123456");
    expect(apiJson).toHaveBeenCalledWith("/auth/signup/verify-otp", {
      method: "POST",
      body: JSON.stringify({
        name: details.name,
        email: details.email,
        phone: details.phone,
        password: details.password,
        marketing_opt_in: false,
        otp: "123456",
      }),
    });
  });
});
