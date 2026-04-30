import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { setAuthToken } from "../utils/api";

/**
 * Hook to automatically set auth token in API requests when session changes
 */
export function useAuth() {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.accessToken) {
      setAuthToken(session.accessToken);
    } else {
      setAuthToken(null);
    }
  }, [session?.accessToken]);

  return {
    isLoading: session === undefined,
    isAuthenticated: !!session,
    user: session?.user,
    userType: session?.user?.userType,
    walletAddress: session?.user?.walletAddress,
  };
}
