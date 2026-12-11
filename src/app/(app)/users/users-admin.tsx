"use client";

import { useActionState, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Icon } from "@/components/icons";
import type { UserRow } from "@/lib/queries";
import { createUser, updateUser } from "@/app/actions/admin";
import { Modal } from "@/components/modal";
import { SubmitButton } from "@/components/client";
import { Notice, PageHeader } from "@/components/ui";

export function UsersAdmin({ users, meId }: { users: UserRow[]; meId: number }) {
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow="Управление"
        title="Сотрудники"
        subtitle="У каждого свой логин: в поставках и журнале видно, кто что внёс"
        actions={
          <button className="btn-primary" onClick={() => setEditing("new")}>
            <Icon name="plus" size={16} /> Добавить
          </button>
        }
      />

      {flash ? (
        <div className="mb-4">
          <Notice kind="ok">{flash}</Notice>
        </div>
      ) : null}

      <div className="card overflow-hidden">
        <ul className="divide-y divide-line">
          {users.map((u) => (
            <li key={u.id} className={`flex items-center gap-3 px-4 py-3 md:px-5 ${u.active ? "" : "opacity-50"}`}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent-line bg-accent-soft text-[13px] font-extrabold text-accent-light">
                {u.name
                  .split(/\s+/)
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate text-[14px] font-medium">
                  {u.name}
                  {u.id === meId ? <span className="text-[12px] font-normal text-faint">это вы</span> : null}
                </p>
                <p className="truncate text-[12px] text-faint">
                  логин: {u.username}
                  {u.active ? "" : " · отключён"}
                </p>
              </div>
              {u.role === "admin" ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-accent/12 px-2 py-1 text-[12px] font-medium text-accent-light">
                  <ShieldCheck size={13} /> Админ
                </span>
              ) : (
                <span className="rounded-md bg-panel-3 px-2 py-1 text-[12px] text-muted">Сотрудник</span>
              )}
              <button
                className="btn h-9 w-9 px-0 text-muted hover:bg-panel-2 hover:text-ink"
                onClick={() => setEditing(u)}
                aria-label={`Изменить: ${u.name}`}
              >
                <Icon name="edit" size={15} />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-[13px] text-faint">
        Администратор может управлять товарами и сотрудниками. Сотрудник вносит поставки, пересчёты и
        заявки.
      </p>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Новый сотрудник" : "Сотрудник"}
      >
        {editing === "new" ? (
          <NewUserForm
            onDone={(m) => {
              setEditing(null);
              setFlash(m);
            }}
          />
        ) : editing ? (
          <EditUserForm
            key={editing.id}
            user={editing}
            isMe={editing.id === meId}
            onDone={(m) => {
              setEditing(null);
              setFlash(m);
            }}
          />
        ) : null}
      </Modal>
    </div>
  );
}

function NewUserForm({ onDone }: { onDone: (msg: string) => void }) {
  const [state, action] = useActionState(createUser, null);
  useEffect(() => {
    if (state?.ok) onDone(state.message ?? "Готово");
  }, [state, onDone]);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="nu-name">
          Имя
        </label>
        <input id="nu-name" name="name" className="field" placeholder="Например, Алия" required autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="nu-username">
            Логин
          </label>
          <input
            id="nu-username"
            name="username"
            className="field"
            autoCapitalize="none"
            autoCorrect="off"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="nu-password">
            Пароль
          </label>
          <input id="nu-password" name="password" className="field" minLength={6} required />
        </div>
      </div>
      <RoleSelect defaultValue="staff" />
      <p className="text-[12px] text-faint">Передайте сотруднику логин и пароль, он сможет войти с телефона.</p>
      {state?.error ? <Notice kind="error">{state.error}</Notice> : null}
      <SubmitButton className="btn-primary w-full" pendingText="Добавляем…">
        Добавить сотрудника
      </SubmitButton>
    </form>
  );
}

function EditUserForm({ user, isMe, onDone }: { user: UserRow; isMe: boolean; onDone: (msg: string) => void }) {
  const [state, action] = useActionState(updateUser, null);
  useEffect(() => {
    if (state?.ok) onDone(state.message ?? "Сохранено");
  }, [state, onDone]);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={user.id} />
      <div>
        <label className="label" htmlFor="eu-name">
          Имя
        </label>
        <input id="eu-name" name="name" className="field" defaultValue={user.name} required />
      </div>
      <p className="-mt-2 text-[13px] text-faint">Логин: {user.username}</p>
      <RoleSelect defaultValue={user.role} disabled={isMe} />
      <div>
        <label className="label" htmlFor="eu-active">
          Доступ
        </label>
        <select id="eu-active" name="active" className="field" defaultValue={user.active ? "1" : "0"} disabled={isMe}>
          <option value="1">Активен</option>
          <option value="0">Отключён (не сможет войти)</option>
        </select>
        {isMe ? <input type="hidden" name="active" value="1" /> : null}
      </div>
      <div>
        <label className="label" htmlFor="eu-password">
          Новый пароль (если нужно сменить)
        </label>
        <input id="eu-password" name="password" className="field" minLength={6} placeholder="Оставьте пустым" />
      </div>
      {state?.error ? <Notice kind="error">{state.error}</Notice> : null}
      <SubmitButton className="btn-primary w-full" pendingText="Сохраняем…">
        Сохранить
      </SubmitButton>
    </form>
  );
}

function RoleSelect({ defaultValue, disabled }: { defaultValue: string; disabled?: boolean }) {
  return (
    <div>
      <label className="label" htmlFor="role">
        Роль
      </label>
      <select id="role" name="role" className="field" defaultValue={defaultValue} disabled={disabled}>
        <option value="staff">Сотрудник</option>
        <option value="admin">Администратор</option>
      </select>
      {disabled ? <input type="hidden" name="role" value={defaultValue} /> : null}
    </div>
  );
}
