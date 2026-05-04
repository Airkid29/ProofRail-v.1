import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import axios from "axios";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password required");
        }

        try {
          const response = await axios.post(`${BACKEND_URL}/api/auth/login`, {
            email: credentials.email,
            password: credentials.password,
          });

          if (response.data.token && response.data.user) {
            return {
              id: response.data.user.id,
              email: response.data.user.email,
              userType: response.data.user.userType,
              walletAddress: response.data.user.walletAddress,
              token: response.data.token,
            };
          }
          throw new Error("Invalid credentials");
        } catch (error) {
          throw new Error(error.response?.data?.error || "Login failed");
        }
      },
    }),

    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      allowDangerousEmailAccountLinking: true,
    }),
  ],

  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "google") {
        try {
          // For Google OAuth, we need to create or update the user on the backend
          const response = await axios.post(`${BACKEND_URL}/api/auth/google-signin`, {
            email: profile?.email,
            googleId: profile?.sub,
            firstName: profile?.given_name,
            lastName: profile?.family_name,
            avatarUrl: profile?.picture,
          });

          if (response.data.token && response.data.user) {
            user.id = response.data.user.id;
            user.userType = response.data.user.userType;
            user.walletAddress = response.data.user.walletAddress;
            user.token = response.data.token;
          }
        } catch (error) {
          console.error("Google sign-in error:", error);
          return false;
        }
      }
      return true;
    },

    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.userType = user.userType;
        token.walletAddress = user.walletAddress;
        token.accessToken = user.token;
      }
      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user.id = token.id;
        session.user.userType = token.userType;
        session.user.walletAddress = token.walletAddress;
        session.accessToken = token.accessToken;
      }
      return session;
    },
  },

  pages: {
    signIn: "/login",
    error: "/login",
    callback: "/dashboard",
  },

  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },

  jwt: {
    secret: process.env.NEXTAUTH_SECRET || "your-secret-key-change-in-production",
    maxAge: 7 * 24 * 60 * 60,
  },

  secret: process.env.NEXTAUTH_SECRET || "your-secret-key-change-in-production",
};

export default NextAuth(authOptions);
