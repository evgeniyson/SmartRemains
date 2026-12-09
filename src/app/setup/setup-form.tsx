"use client";

import { useActionState } from "react";
import { setupAdmin } from "@/app/actions/auth";
import { SubmitButton } from "@/components/client";
import { Notice } from "@/components/ui";

export function SetupForm() {
  const [state, action] = useActionState(setupAdmin, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="name">
          Ваше имя
        </label>
        <input id="name" name="name" className="field" placeholder="Например, Евгений" required autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="username">
          Логин для входа
        </label>
        <input
          id="username"
          name="username"
          className="field"
          placeholder="admin"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="username"
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Пароль (не короче 6 символов)
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="field"
          autoComplete="new-password"
          minLength={6}
          required
        />
      </div>
      {state?.error ? <Notice kind="error">{state.error}</Notice> : null}
      <SubmitButton className="btn-primary mt-1 w-full" pendingText="Создаём…">
        Создать и войти
      </SubmitButton>
    </form>
  );
}
