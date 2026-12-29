import { ClerkProvider } from "@clerk/nextjs";
import { SiteFooter, SiteNav, Styles } from "@/components/chrome";
import { AccountBar } from "@/components/account/account-bar";

// Member pages only: Clerk is loaded here, never on the public pages.
export const dynamic = "force-dynamic";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/my-listings"
      signUpFallbackRedirectUrl="/my-listings"
      afterSignOutUrl="/"
      appearance={{ variables: { colorPrimary: "#2547C4", fontFamily: "inherit", borderRadius: "10px" } }}
    >
      <Styles sheets={["/style.css", "/nav.css", "/account.css"]} />
      <a className="skip" href="#content">Skip to content</a>
      <SiteNav active={null} />
      <AccountBar />
      <main className="wrap account" id="content" tabIndex={-1}>{children}</main>
      <SiteFooter active={null}>
        Restaurant owners and event organisers can claim their listing to keep its details right. We check every claim and change by hand.
      </SiteFooter>
    </ClerkProvider>
  );
}
