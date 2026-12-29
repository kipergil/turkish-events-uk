import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };

export default function SignUpPage() {
  return (
    <div className="account-auth">
      <h1 className="prose-title">Create an account</h1>
      <p className="account-lede">You need an account to claim a restaurant or event you run. We only use your email to tell you about your claims.</p>
      <SignUp />
    </div>
  );
}
