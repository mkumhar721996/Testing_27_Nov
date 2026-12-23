import { PRODUCT_NAME } from "@/lib/product";
import { Icon } from "./icon";
import { SessionWatcher } from "./session-watcher";
import { TopBarMenu } from "./top-bar-menu";

export function TopBar({ activeOrganization }: { activeOrganization?: { name: string } | null }) {
  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--space-2)",
        minHeight: "var(--header-height)",
        padding: "0 var(--page-gutter)",
        background: "var(--color-surface)",
        borderBottom: "var(--border-width) solid var(--color-border)",
      }}
    >
      <strong className="signin-logo">
        <span className="signin-mark" aria-hidden="true">
          E
        </span>
        {PRODUCT_NAME}
      </strong>
      {activeOrganization ? (
        <span
          className="org-chip"
          role="status"
          aria-label={`Current organization: ${activeOrganization.name}`}
        >
          <Icon name="users" />
          <small>Organization</small> {activeOrganization.name}
        </span>
      ) : null}
      <TopBarMenu />
      <SessionWatcher />
    </header>
  );
}
