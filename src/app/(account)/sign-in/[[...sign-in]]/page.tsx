import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default function SignInPage() {
  return (
    <div className="account-auth">
      <h1 className="prose-title">Sign in</h1>
      <p className="account-lede">For restaurant owners and event organisers who manage a listing. We email you a one-time code; there&apos;s no password.</p>
      <SignIn />
    </div>
  );
}
