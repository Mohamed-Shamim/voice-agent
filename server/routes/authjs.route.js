import { ExpressAuth } from "@auth/express";
import { skipCSRFCheck } from "@auth/core";
import Google from "@auth/core/providers/google";
import GitHub from "@auth/core/providers/github";
import { query } from "../api/db.js";
import jwt from "jsonwebtoken";

// Make sure to export authConfig so it can be used elsewhere like in middleware if needed
export const authConfig = {
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    }),
  ],

  session: {
    strategy: "jwt",
  },

  skipCSRFCheck: skipCSRFCheck,

  callbacks: {
    async redirect({ url, baseUrl }) {
      const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
      if (url.startsWith("/")) {
        return `${clientUrl}${url}`;
      }
      if (url.startsWith(clientUrl)) {
        return url;
      }
      return `${clientUrl}/dashboard`;
    },

    async signIn({ user, account }) {
      try {
        const { email, name } = user;
        
        // Check if user exists
        const result = await query(
          "SELECT * FROM public.users WHERE email = $1",
          [email]
        );

        let existingUser = result.rows[0];

        if (!existingUser) {
          // Add user if we don't have them
          // Note: password_hash isn't required for OAuth, we just fill basic info
          const insertResult = await query(
            "INSERT INTO public.users (email, name, is_verified) VALUES ($1, $2, true) RETURNING id, email, name",
            [email, name]
          );
          existingUser = insertResult.rows[0];
        } else if (!existingUser.is_verified) {
            // Auto verify if logging in through GitHub/Google using same email
            await query("UPDATE public.users SET is_verified = true WHERE id = $1", [existingUser.id]);
        }

        // Attach DB user id to OAuth user object
        user.id = existingUser.id;
        return true;
      } catch (err) {
        console.error("[Auth.js] signIn callback error:", err);
        return false;
      }
    },

    async jwt({ token, user }) {
      if (user) {
        // user object is only passed in the first time during sign in
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.name = token.name;
        session.user.email = token.email;
      }
      return session;
    },
  },

  jwt: {
    // Override the default JWE encoding to use our custom jsonwebtoken system
    encode: async ({ token }) => {
      const jwtToken = jwt.sign(token, process.env.JWT_SECRET, { expiresIn: '7d' });
      return jwtToken;
    },
    decode: async ({ token }) => {
      if (!token) return null;
      try {
        return jwt.verify(token, process.env.JWT_SECRET);
      } catch (e) {
        return null;
      }
    }
  },

  secret: process.env.JWT_SECRET,
  trustHost: true
};

export const authjsHandler = ExpressAuth(authConfig);
