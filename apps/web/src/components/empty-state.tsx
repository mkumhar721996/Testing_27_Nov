import type { ReactNode } from "react";
import { Icon } from "./icon";

type EmptyStateProps = {
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
  art?: ReactNode;
};

export function EmptyState({ title, message, actionLabel, onAction, art }: EmptyStateProps) {
  return (
    <div className="empty-state">
      {art}
      <h2 className="empty-title">{title}</h2>
      <p>{message}</p>
      <button className="btn btn-primary" type="button" onClick={onAction}>
        <Icon name="plus" />
        {actionLabel}
      </button>
    </div>
  );
}
