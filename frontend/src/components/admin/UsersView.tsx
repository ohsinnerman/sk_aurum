"use client";

import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/Toast";
import { AdminApiError, errorMessage } from "@/lib/admin/api";
import { formatDateTime } from "@/lib/admin/format";
import { useCreateUser, useDeleteUser, useUsers } from "@/lib/admin/hooks";
import type { ManagedUser } from "@/lib/admin/types";
import { OwnerOnly } from "./OwnerOnly";
import { useUser } from "./user-context";
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  Notice,
  PageHeader,
  QueryState,
  TableWrap,
  TextField,
  td,
  th,
} from "./ui";

function NewUserForm({ onDone }: { onDone: () => void }) {
  const create = useCreateUser();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      next.email = "Enter a valid email address.";
    if (password.length < 12)
      next.password = "Use at least 12 characters, mixing letters, numbers and symbols.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;
    try {
      await create.mutateAsync({ email: email.trim(), password });
      toast({
        title: "Editor created",
        description: `Share the password with ${email.trim()} privately.`,
      });
      onDone();
    } catch (err) {
      if (err instanceof AdminApiError && Object.keys(err.fieldErrors).length)
        setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <TextField
        label="Email address"
        type="email"
        required
        data-autofocus
        value={email}
        error={errors.email}
        autoComplete="off"
        onChange={(e) => setEmail(e.target.value)}
      />
      <TextField
        label="Password"
        type="password"
        required
        value={password}
        error={errors.password}
        autoComplete="new-password"
        hint="At least 12 characters. The new user is an Editor."
        onChange={(e) => setPassword(e.target.value)}
      />
      <div className="flex justify-end gap-3 pt-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          Create editor
        </Button>
      </div>
    </form>
  );
}

export function UsersView() {
  const me = useUser();
  const users = useUsers();
  const remove = useDeleteUser();
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ManagedUser | null>(null);

  async function onDelete() {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast({ title: "User deleted" });
    } catch (err) {
      toast({ title: "Could not delete the user", description: errorMessage(err) });
    }
    setDeleting(null);
  }

  return (
    <OwnerOnly title="Users">
      <PageHeader
        title="Users"
        description="People who can sign in to this admin."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            New editor
          </Button>
        }
      />
      <QueryState isLoading={users.isPending} error={users.error} onRetry={() => users.refetch()}>
        <TableWrap label="Users">
          <table className="w-full min-w-[36rem] border-collapse">
            <caption className="sr-only">Admin users</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Email
                </th>
                <th scope="col" className={th}>
                  Role
                </th>
                <th scope="col" className={th}>
                  Last sign in
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(users.data ?? []).map((u) => (
                <tr key={u.id}>
                  <th scope="row" className={`${td} text-left font-semibold`}>
                    {u.email}
                    {u.id === me.id ? (
                      <span className="ml-2 font-normal text-ink-500">(you)</span>
                    ) : null}
                  </th>
                  <td className={td}>
                    <Badge tone={u.role === "OWNER" ? "gold" : "neutral"}>
                      {u.role === "OWNER" ? "Owner" : "Editor"}
                    </Badge>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{formatDateTime(u.lastLoginAt)}</td>
                  <td className={td}>
                    {u.id === me.id ? (
                      <span className="text-sm text-ink-500">You cannot delete yourself</span>
                    ) : (
                      <Button
                        variant="danger"
                        onClick={() => setDeleting(u)}
                        aria-label={`Delete ${u.email}`}
                      >
                        Delete
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </QueryState>

      <Dialog open={creating} onClose={() => setCreating(false)} title="New editor">
        {creating ? <NewUserForm onDone={() => setCreating(false)} /> : null}
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.email ?? "user"}?`}
        description="They will no longer be able to sign in."
        confirmLabel="Delete user"
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={onDelete}
      />
    </OwnerOnly>
  );
}
