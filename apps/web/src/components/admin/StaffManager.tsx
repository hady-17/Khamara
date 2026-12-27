'use client';

import { useState } from 'react';
import {
  grantRoleSchema,
  hasPermission,
  type Permission,
  type Role,
  type StaffMember,
} from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { useCan, useUser } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { grantRole, listRoles, listStaff, revokeStaff, updateStaff } from '@/lib/admin';
import { formatDate } from '@/lib/formatters';
import { fieldText } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';
import { ConfirmDelete } from './ConfirmDelete';
import { teamError } from './teamErrors';
import { usePinGate } from './usePinGate';

/** A role's name is whatever the store called it, so it is never translated. */
const RoleOptions = ({ roles }: { roles: Role[] }) =>
  roles.map((role) => (
    <option key={role.id} value={role.id}>
      {role.name}
    </option>
  ));

export function StaffManager() {
  const t = useTranslations('Admin');
  const locale = useLocale();
  const canWrite = useCan()('users:write');
  const me = useUser();
  const { data: staff, failed, reload } = useLoad(listStaff);
  // Choosing a role needs `roles:read`. Without it the list still shows, and nothing can be changed.
  const rolesLoad = useLoad(listRoles);
  const roles = rolesLoad.data;
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const showProblem = (error: unknown) => {
    const code = teamError(error);
    setProblem(code ? t(`team.errors.${code}`) : t('failed'));
  };
  const { ask, dialog } = usePinGate(showProblem, () => {
    setAdding(false);
    setChanging(null);
    reload();
    rolesLoad.reload();
  });

  /** Admins can only give or manage what they hold themselves. */
  const held = me?.permissions ?? [];
  const holdsAll = (role: Role) =>
    role.permissions.every((p) => hasPermission(held, p as Permission));
  const assignable = (roles ?? []).filter(holdsAll);

  const manageable = (member: StaffMember) => {
    if (!canWrite || member.id === me?.id) return false;
    const role = roles?.find((r) => r.id === member.role.id);
    return Boolean(role && holdsAll(role));
  };

  return (
    <AdminPage
      title={t('nav.staff')}
      permission="users:read"
      action={
        canWrite &&
        !adding &&
        assignable.length > 0 && (
          <Button
            onClick={() => {
              setProblem(null);
              setAdding(true);
            }}
          >
            {t('staff.add')}
          </Button>
        )
      }
    >
      <div className="max-w-4xl space-y-7">
        <p className="max-w-2xl text-espresso/80">{t('staff.intro')}</p>
        {problem && (
          <p role="alert" className="font-medium text-burgundy">
            {problem}
          </p>
        )}
        {adding && (
          <Sheet title={t('staff.newTitle')}>
            <GrantForm
              roles={assignable}
              onCancel={() => setAdding(false)}
              onSubmit={(email, roleId) => {
                const role = assignable.find((r) => r.id === roleId);
                ask({
                  title: t('staff.pinGrant', { email }),
                  description: role?.name,
                  run: (pin) => grantRole({ email, roleId, pin }),
                });
              }}
            />
          </Sheet>
        )}
        {!staff ? (
          <LoadState failed={failed} onRetry={reload} />
        ) : staff.length === 0 ? (
          <EmptyState title={t('staff.emptyTitle')} text={t('staff.emptyText')} />
        ) : (
          <Sheet>
            <ul>
              {staff.map((member) => {
                const mine = member.id === me?.id;
                return (
                  <li key={member.id} className="border-b border-foil/30 py-4 last:border-b-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                      <div className={member.isActive ? undefined : 'opacity-70'}>
                        <p className="font-display text-2xl">
                          <bdi>{member.fullName}</bdi>
                          {mine && (
                            <span className="ms-3 align-middle font-sans text-base text-forest">
                              {t('staff.you')}
                            </span>
                          )}
                          {!member.isActive && (
                            <span className="ms-3 align-middle font-sans text-base text-burgundy">
                              {t('staff.off')}
                            </span>
                          )}
                        </p>
                        {member.email && (
                          <p className="mt-1 text-espresso/80">
                            <bdi dir="ltr">{member.email}</bdi>
                          </p>
                        )}
                        <p className="mt-1">
                          <bdi>{member.role.name}</bdi>
                          <span aria-hidden="true"> · </span>
                          {t('staff.since', { date: formatDate(member.createdAt, locale) })}
                        </p>
                        {!member.hasPin && (
                          <p className="mt-1 text-sm text-burgundy">{t('staff.noPin')}</p>
                        )}
                      </div>
                      {manageable(member) && changing !== member.id && (
                        <div className="flex flex-wrap items-center gap-x-5">
                          <button
                            type="button"
                            aria-label={t('staff.changeNamed', { name: member.fullName })}
                            onClick={() => {
                              setProblem(null);
                              setChanging(member.id);
                            }}
                            className="py-2 font-medium underline underline-offset-4"
                          >
                            {t('staff.change')}
                          </button>
                          <button
                            type="button"
                            aria-label={
                              member.isActive
                                ? t('staff.switchOffNamed', { name: member.fullName })
                                : t('staff.switchOnNamed', { name: member.fullName })
                            }
                            onClick={() => {
                              setProblem(null);
                              ask({
                                title: member.isActive
                                  ? t('staff.pinSwitchOff', { name: member.fullName })
                                  : t('staff.pinSwitchOn', { name: member.fullName }),
                                run: (pin) =>
                                  updateStaff(member.id, { isActive: !member.isActive, pin }),
                              });
                            }}
                            className="py-2 font-medium underline underline-offset-4"
                          >
                            {member.isActive ? t('staff.switchOff') : t('staff.switchOn')}
                          </button>
                          <ConfirmDelete
                            label={t('staff.removeNamed', { name: member.fullName })}
                            onConfirm={() => {
                              setProblem(null);
                              ask({
                                title: t('staff.pinRemove', { name: member.fullName }),
                                run: (pin) => revokeStaff(member.id, pin),
                              });
                              return Promise.resolve();
                            }}
                          />
                        </div>
                      )}
                    </div>
                    {changing === member.id && (
                      <ChangeRole
                        current={member.role.id}
                        roles={assignable}
                        onCancel={() => setChanging(null)}
                        onSubmit={(roleId) =>
                          ask({
                            title: t('staff.pinChange', { name: member.fullName }),
                            description: assignable.find((r) => r.id === roleId)?.name,
                            run: (pin) => updateStaff(member.id, { roleId, pin }),
                          })
                        }
                      />
                    )}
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

function GrantForm({
  roles,
  onSubmit,
  onCancel,
}: {
  roles: Role[];
  onSubmit: (email: string, roleId: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('Admin.staff');
  const tForms = useTranslations('Forms');
  const { check, clearOnInput, field } = useFormErrors();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const input = check(
          grantRoleSchema.pick({ email: true, roleId: true }),
          { email: fieldText(form, 'email'), roleId: fieldText(form, 'roleId') },
          form,
        );
        if (input) onSubmit(input.email, input.roleId);
      }}
      noValidate
      onInput={clearOnInput}
      className="grid items-start gap-5 sm:grid-cols-2"
    >
      <Input
        {...field('email')}
        label={t('email')}
        hint={t('emailHint')}
        type="email"
        dir="ltr"
        autoComplete="off"
        autoFocus
        required
      />
      <Select {...field('roleId')} label={t('role')} defaultValue={roles[0]?.id} required>
        <RoleOptions roles={roles} />
      </Select>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button type="submit">{t('continue')}</Button>
        <Button variant="outline" onClick={onCancel}>
          {tForms('cancel')}
        </Button>
      </div>
    </form>
  );
}

function ChangeRole({
  current,
  roles,
  onSubmit,
  onCancel,
}: {
  current: string;
  roles: Role[];
  onSubmit: (roleId: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('Admin.staff');
  const tForms = useTranslations('Forms');
  const name = `role-${current}`;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const roleId = fieldText(event.currentTarget, name);
        if (roleId && roleId !== current) onSubmit(roleId);
        else onCancel();
      }}
      className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-3"
    >
      <Select name={name} label={t('role')} defaultValue={current} className="min-w-56">
        <RoleOptions roles={roles} />
      </Select>
      <Button type="submit">{t('continue')}</Button>
      <Button variant="outline" onClick={onCancel}>
        {tForms('cancel')}
      </Button>
    </form>
  );
}
