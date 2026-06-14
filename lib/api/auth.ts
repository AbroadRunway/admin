import { apiRequest } from "@/lib/api/client";
import type { AdminUser } from "@/lib/auth/storage";

export const authApi = {
  sendOtp(phone: string) {
    return apiRequest<string | undefined>(
      "/api/v1/auth/send-otp",
      {
        method: "POST",
        body: JSON.stringify({ phone }),
      },
      { auth: false }
    );
  },

  verifyOtp(phone: string, otp: string) {
    return apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: AdminUser;
      isNewUser: boolean;
      isOnboarded: boolean;
    }>(
      "/api/v1/auth/verify-otp",
      {
        method: "POST",
        body: JSON.stringify({ phone, otp }),
      },
      { auth: false }
    );
  },

  logout(refreshToken: string) {
    return apiRequest<void>(
      "/api/v1/auth/logout",
      {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      },
      { auth: false }
    );
  },
};

