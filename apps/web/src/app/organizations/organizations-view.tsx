"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { CreateOrganizationForm } from "./create-organization-form";

export type Organization = {
  id: string;
  name: string;
  currency: string;
  role: "admin" | "member";
  member_count: number;
};

type Load = { status: "loading" } | { status: "error" } | { status: "ready" };

export function OrganizationsView() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Organization | null>(null);

  const fetchOrganizations = useCallback(async () => {
    setLoad({ status: "loading" });
    try {
      const res = await fetch("/api/organizations", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setOrganizations(await res.json());
      setLoad({ status: "ready" });
    } catch {
      setLoad({ status: "error" });
    }
  }, []);

  useEffect(() => {
    void fetchOrganizations();
  }, [fetchOrganizations]);

  const newOrganization = (
    <button className="btn btn-primary" type="button" onClick={() => setCreating(true)}>
      <Icon name="plus" />
      New organization
    </button>
  );

  function handleCreated(organization: Organization) {
    setOrganizations((current) => [...current, organization]);
    setCreated(organization);
    setCreating(false);
  }

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Organizations</h1>
        {!creating && <div className="page-actions">{newOrganization}</div>}
      </div>
      <div className="page-body">
        {creating && (
          <CreateOrganizationForm onCreated={handleCreated} onCancel={() => setCreating(false)} />
        )}
        {created && (
          <div className="alert alert-success" role="status">
            {`${created.name} is created. You are its first admin and its currency is fixed.`}
          </div>
        )}
        {load.status === "loading" && (
          <div aria-busy="true">
            <p className="text-muted" role="status">
              Loading your organizations.
            </p>
            <div className="stack">
              {[0, 1].map((row) => (
                <div className="skeleton org-skeleton" key={row} />
              ))}
            </div>
          </div>
        )}
        {load.status === "error" && (
          <div className="alert alert-danger" role="alert">
            <strong>We could not load your organizations.</strong> Nothing was changed. Check your
            connection and try again.
            <div className="org-actions">
              <button
                className="btn btn-primary btn-sm"
                type="button"
                onClick={() => void fetchOrganizations()}
              >
                Try again
              </button>
            </div>
          </div>
        )}
        {load.status === "ready" && organizations.length === 0 && !creating && (
          <div className="empty-state">
            <p>
              You are not a member of any organization yet. Create one to start tracking expenses,
              or ask an admin to invite you.
            </p>
            {newOrganization}
          </div>
        )}
        {load.status === "ready" && organizations.length > 0 && (
          <>
            <p className="text-muted">
              Your organization owns its expenses, categories and budgets. This list shows every
              organization you belong to.
            </p>
            <ul className="org-list stack">
              {organizations.map((org) => (
                <li className="list-row org-row" key={org.id}>
                  <div>
                    <div className="org-title">
                      <span className="org-name">{org.name}</span>
                      <span className="badge">{org.role === "admin" ? "Admin" : "Member"}</span>
                      {created?.id === org.id && <span className="badge badge-success">New</span>}
                    </div>
                    <div className="org-meta">
                      {`Currency ${org.currency}, fixed at creation. ${org.member_count} ${
                        org.member_count === 1 ? "member" : "members"
                      }.`}
                      {org.role === "member" && (
                        <>
                          {" "}
                          <span>Only admins manage this organization.</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Link
                    className="btn btn-secondary btn-sm"
                    href={`/organizations/${org.id}/expenses`}
                    aria-label={`Expenses in ${org.name}`}
                  >
                    Expenses
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
