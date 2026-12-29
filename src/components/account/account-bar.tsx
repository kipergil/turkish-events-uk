import { Show, SignInButton, UserButton } from "@clerk/nextjs";

export function AccountBar() {
  return (
    <div className="account-bar">
      <div className="wrap account-bar-inner">
        <a href="/my-listings" className="account-home">My listings</a>
        <Show when="signed-in"><UserButton /></Show>
        <Show when="signed-out"><SignInButton mode="redirect"><button type="button" className="act">Sign in</button></SignInButton></Show>
      </div>
    </div>
  );
}
