import Link from "next/link";
import { Icon } from "./icon";

export function PublicTopBar() {
  return (
    <header className="topbar">
      <span className="brand">Product</span>
      <Link className="btn btn-secondary" href="/signin">
        <Icon name="user" />
        Sign in
      </Link>
    </header>
  );
}
