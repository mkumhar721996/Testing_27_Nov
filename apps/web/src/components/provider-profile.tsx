"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addPostcode,
  fetchProfile,
  removePostcode,
  removeService,
  saveService,
  type FieldErrors,
  type Profile,
  type Service,
} from "@/lib/provider-api";
import { ConfirmRemoveDialog } from "./confirm-remove-dialog";
import { BookingsNote, ListingStatus } from "./listing-status";
import { PostcodePanel } from "./postcode-panel";
import { ServiceDialog } from "./service-dialog";
import { ServiceList } from "./service-list";

type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready"; profile: Profile };
type Dialog =
  | { kind: "service"; service?: Service }
  | { kind: "remove-service"; service: Service }
  | { kind: "remove-postcode"; code: string }
  | null;

const TOAST_MS = 5000;

export function ProviderProfile() {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [removeError, setRemoveError] = useState("");
  const [toast, setToast] = useState("");

  const refresh = useCallback(async (initial: boolean) => {
    if (initial) setLoad({ kind: "loading" });
    try {
      setLoad({ kind: "ready", profile: await fetchProfile() });
    } catch {
      // A failed refresh after a save keeps the profile on screen rather than hiding it.
      if (initial) setLoad({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const closeDialog = () => {
    setDialog(null);
    setRemoveError("");
  };

  async function onSaveService(name: string, price: string): Promise<FieldErrors> {
    const editing = dialog?.kind === "service" ? dialog.service : undefined;
    const errors = await saveService(editing?.id ?? null, name, price);
    if (Object.keys(errors).length > 0) return errors;
    closeDialog();
    setToast("Saved. Customers see it once operations staff approve.");
    await refresh(false);
    return {};
  }

  async function onAddPostcode(code: string): Promise<string | null> {
    const errors = await addPostcode(code);
    const message = errors.code ?? errors.form;
    if (message) return message;
    setToast(`Postcode ${code} added. Customers see it once approved.`);
    await refresh(false);
    return null;
  }

  async function confirmRemove() {
    if (dialog?.kind !== "remove-service" && dialog?.kind !== "remove-postcode") return;
    const errors =
      dialog.kind === "remove-service"
        ? await removeService(dialog.service.id)
        : await removePostcode(dialog.code);
    const message = errors.name ?? errors.code ?? errors.form;
    if (message) return setRemoveError(message);
    closeDialog();
    setToast("Removed. Customers no longer find it in search.");
    await refresh(false);
  }

  if (load.kind === "loading") {
    return (
      <section aria-busy="true" aria-label="Loading your profile">
        {[0, 1, 2, 3].map((n) => (
          <div className="skeleton sk" key={n} />
        ))}
      </section>
    );
  }

  if (load.kind === "error") {
    return (
      <div className="alert alert-danger" role="alert">
        <div>
          <strong>Your profile didn&apos;t load.</strong> Your saved changes are safe. Check your
          connection and try again.
          <div className="alert-actions">
            <button className="btn btn-secondary" type="button" onClick={() => refresh(true)}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { profile } = load;
  const pending =
    profile.services.filter((s) => s.pending).length +
    profile.postcodes.filter((c) => c.pending).length;

  return (
    <>
      <div className="profile">
        <div className="stack">
          {pending > 0 && (
            <div className="alert alert-info" role="status">
              <div>
                <strong>
                  {pending} {pending === 1 ? "change is" : "changes are"} awaiting approval.
                </strong>{" "}
                Customers keep seeing your current listing until operations staff approve.
              </div>
            </div>
          )}
          <ServiceList
            services={profile.services}
            onAdd={() => setDialog({ kind: "service" })}
            onEdit={(service) => setDialog({ kind: "service", service })}
            onRemove={(service) => setDialog({ kind: "remove-service", service })}
          />
        </div>
        <aside className="stack" aria-label="Listing and area">
          <ListingStatus profile={profile} />
          <PostcodePanel
            postcodes={profile.postcodes}
            onAdd={onAddPostcode}
            onRemove={(code) => setDialog({ kind: "remove-postcode", code })}
          />
          <BookingsNote />
        </aside>
      </div>

      {dialog?.kind === "service" && (
        <ServiceDialog service={dialog.service} onSave={onSaveService} onClose={closeDialog} />
      )}
      {dialog?.kind === "remove-service" && (
        <ConfirmRemoveDialog
          title={`Remove ${dialog.service.name}?`}
          body="It leaves your profile and customer search results. Bookings already made for it stay as they are."
          confirmLabel="Remove service"
          error={removeError}
          onConfirm={confirmRemove}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "remove-postcode" && (
        <ConfirmRemoveDialog
          title={`Remove postcode ${dialog.code}?`}
          body="Customers at this postcode will no longer find you. Bookings already made there stay as they are."
          confirmLabel="Remove postcode"
          error={removeError}
          onConfirm={confirmRemove}
          onClose={closeDialog}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
