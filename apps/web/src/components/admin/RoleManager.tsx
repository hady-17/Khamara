'use client';

import { useState } from 'react';
import {
  createRoleSchema,
  hasPermission,
  PERMISSION_RESOURCES,
  type Permission,
  type PermissionResource,
  type Role,
} from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useCan, useUser } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { createRole, deleteRole, listRoles, updateRole } from '@/lib/admin';
import { fieldText } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';
import { ConfirmDelete } from './ConfirmDelete';
import { teamError } from './teamErrors';
import { usePinGate } from './usePinGate';

type Level = 'none' | 'read' | 'write';
const LEVELS: Level[] = ['none', 'read', 'write'];

const levelOf = (permissions: readonly string[], resource: PermissionResource): Level =>
  permissions.includes(`${resource}:write`)
    ? 'write'
    : permissions.includes(`${resource}:read`)
      ? 'read'
      : 'none';

export function RoleManager() {
  const t = useTranslations('Admin');
  const canWrite = useCan()('roles:write');
  const held = useUser()?.permissions ?? [];
  const { data: roles, failed, reload } = useLoad(listRoles);
  // One form at a time: a new role, or the one being changed.
  const [editing, setEditing] = useState<Role | 'new' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const showProblem = (error: unknown) => {
    const code = teamError(error);
    setProblem(code ? t(`team.errors.${code}`) : t('failed'));
  };
  const { ask, dialog } = usePinGate(showProblem, () => {
    setEditing(null);
    reload();
  });

  /** Admins can only change what they hold themselves. */
  const holdsAll = (role: Role) =>
    role.permissions.every((p) => hasPermission(held, p as Permission));

  const form = roles && editing && (
    <RoleForm
      key={editing === 'new' ? 'new' : editing.id}
      role={editing === 'new' ? undefined : editing}
      onCancel={() => setEditing(null)}
      onSubmit={(name, permissions) =>
        ask(
          editing === 'new'
            ? {
                title: t('roles.pinCreate', { name }),
                run: (pin) => createRole({ name, permissions, pin }),
              }
            : {
                title: t('roles.pinUpdate', { name: editing.name }),
                run: (pin) => updateRole(editing.id, { name, permissions, pin }),
              },
        )
      }
    />
  );

  return (
    <AdminPage
      title={t('nav.roles')}
      permission="roles:read"
      action={
        canWrite &&
        editing !== 'new' && (
          <Button
            onClick={() => {
              setProblem(null);
              setEditing('new');
            }}
          >
            {t('roles.add')}
          </Button>
        )
      }
    >
      <div className="max-w-4xl space-y-7">
        <p className="max-w-2xl text-espresso/80">{t('roles.intro')}</p>
        {problem && (
          <p role="alert" className="font-medium text-burgundy">
            {problem}
          </p>
        )}
        {editing === 'new' && <Sheet title={t('roles.newTitle')}>{form}</Sheet>}
        {!roles ? (
          <LoadState failed={failed} onRetry={reload} />
        ) : roles.length === 0 ? (
          <EmptyState title={t('roles.emptyTitle')} text={t('roles.emptyText')} />
        ) : (
          <Sheet>
            <ul>
              {roles.map((role) => {
                if (editing !== 'new' && editing?.id === role.id) {
                  return (
                    <li key={role.id} className="border-b border-foil/30 py-4 last:border-b-0">
                      {form}
                    </li>
                  );
                }
                return (
                  <li key={role.id} className="border-b border-foil/30 py-4 last:border-b-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                      <div>
                        <p className="font-display text-2xl">
                          <bdi>{role.name}</bdi>
                          {role.isSystem && (
                            <span className="ms-3 align-middle font-sans text-base text-forest">
                              {t('roles.builtIn')}
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-espresso/80">
                          {t('roles.accounts', { count: role.userCount })}
                        </p>
                        <Access role={role} />
                      </div>
                      {canWrite && !role.isSystem && holdsAll(role) && (
                        <div className="flex flex-wrap items-center gap-x-5">
                          <button
                            type="button"
                            aria-label={t('roles.editNamed', { name: role.name })}
                            onClick={() => {
                              setProblem(null);
                              setEditing(role);
                            }}
                            className="py-2 font-medium underline underline-offset-4"
                          >
                            {t('edit')}
                          </button>
                          <ConfirmDelete
                            label={t('roles.removeNamed', { name: role.name })}
                            onConfirm={() => {
                              setProblem(null);
                              ask({
                                title: t('roles.pinDelete', { name: role.name }),
                                run: (pin) => deleteRole(role.id, pin),
                              });
                              return Promise.resolve();
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Sheet>
        )}
      </div>
      {dialog}
    </AdminPage>
  );
}

/** What a role can do, one line per level. */
function Access({ role }: { role: Role }) {
  const t = useTranslations('Admin.roles');
  const levels = PERMISSION_RESOURCES.map((r) => [r, levelOf(role.permissions, r)] as const);
  if (levels.every(([, level]) => level === 'write')) {
    return <p className="mt-2">{t('everything')}</p>;
  }
  const names = (level: Level) =>
    levels
      .filter(([, l]) => l === level)
      .map(([resource]) => t(`resources.${resource}`))
      .join(' · ');
  const edit = names('write');
  const view = names('read');
  if (!edit && !view) return <p className="mt-2 text-espresso/80">{t('nothing')}</p>;
  return (
    <dl className="mt-2 space-y-1">
      {edit && (
        <div>
          <dt className="inline font-medium">{t('levels.write')}: </dt>
          <dd className="inline">{edit}</dd>
        </div>
      )}
      {view && (
        <div>
          <dt className="inline font-medium">{t('levels.read')}: </dt>
          <dd className="inline">{view}</dd>
        </div>
      )}
    </dl>
  );
}

type FormProps = {
  /** The role to change. Leave out to add one. */
  role?: Role;
  onSubmit: (name: string, permissions: string[]) => void;
  onCancel: () => void;
};

function RoleForm({ role, onSubmit, onCancel }: FormProps) {
  const t = useTranslations('Admin.roles');
  const tForms = useTranslations('Forms');
  const can = useCan();
  const { check, clearOnInput, field } = useFormErrors();
  const [empty, setEmpty] = useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const permissions = PERMISSION_RESOURCES.flatMap((resource) => {
      const level = data.get(`level-${resource}`);
      return level === 'write' || level === 'read' ? [`${resource}:${level}`] : [];
    });
    const input = check(
      createRoleSchema.pick({ name: true }),
      { name: fieldText(form, 'name') },
      form,
    );
    setEmpty(permissions.length === 0);
    if (!input || permissions.length === 0) return;
    onSubmit(input.name, permissions);
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      onInput={(event) => {
        clearOnInput(event);
        setEmpty(false);
      }}
      className="space-y-6"
    >
      <Input
        {...field('name')}
        label={t('name')}
        defaultValue={role?.name}
        maxLength={60}
        autoFocus
        required
        className="max-w-md"
      />
      <div>
        <p className="mb-1 font-medium">{t('permissions')}</p>
        <p className="mb-4 text-sm text-espresso/80">{t('permissionsHint')}</p>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {PERMISSION_RESOURCES.map((resource) => {
            const current = levelOf(role?.permissions ?? [], resource);
            return (
              <fieldset key={resource}>
                <legend className="mb-1 font-medium">{t(`resources.${resource}`)}</legend>
                <div className="flex flex-wrap gap-x-5">
                  {LEVELS.map((level) => {
                    // Only what this admin holds can be handed out.
                    const allowed = level === 'none' || can(`${resource}:${level}`);
                    return (
                      <label
                        key={level}
                        className="flex min-h-11 items-center gap-2 has-[:disabled]:opacity-50"
                      >
                        <input
                          type="radio"
                          name={`level-${resource}`}
                          value={level}
                          defaultChecked={current === level}
                          disabled={!allowed}
                          className="size-5 accent-forest"
                        />
                        {t(`levels.${level}`)}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
        <p role="alert" className="mt-3 font-medium text-burgundy empty:hidden">
          {empty && t('noPermissions')}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{tForms('save')}</Button>
        <Button variant="outline" onClick={onCancel}>
          {tForms('cancel')}
        </Button>
      </div>
    </form>
  );
}
