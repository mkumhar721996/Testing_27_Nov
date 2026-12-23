import { Icon } from "@/components/icon";

export function PublicTopBar() {
  return (
    <header className="topbar">
      <span className="brand">Product</span>
      <a className="btn btn-secondary" href="/signin">
        <Icon name="user" />
        Sign in
      </a>
    </header>
  );
}
