'use client';

import { useState } from 'react';
import { createCategorySchema, type CategoryNode } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { deleteCategory, getAdminCategories, saveCategory } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { localName } from '@/lib/formatters';
import { fieldText, parseCount, toSlug } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';
import { ConfirmDelete } from './ConfirmDelete';
import { CategoryOptions } from './ProductFields';

const isConflict = (error: unknown) => error instanceof ApiRequestError && error.status === 409;

export function CategoryManager() {
  const t = useTranslations('Admin');
  const locale = useLocale();
  const canWrite = useCan()('categories:write');
  const { data: tree, failed, reload } = useLoad(getAdminCategories);
  // One form at a time: a new category, or the one being changed.
  const [editing, setEditing] = useState<CategoryNode | 'new' | null>(null);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);

  async function remove(category: CategoryNode) {
    setProblem(null);
    try {
      await deleteCategory(category.id);
      reload();
    } catch (error) {
      const text = isConflict(error) ? t('categories.notEmpty') : t('failed');
      setProblem({ id: category.id, text });
    }
  }

  const form = tree && editing && (
    <CategoryForm
      key={editing === 'new' ? 'new' : editing.id}
      category={editing === 'new' ? undefined : editing}
      tree={tree}
      onCancel={() => setEditing(null)}
      onSaved={() => {
        setEditing(null);
        reload();
      }}
    />
  );

  const list = (nodes: CategoryNode[], nested = false) => (
    <ul className={nested ? 'ms-2 border-s border-foil ps-5 sm:ps-7' : undefined}>
      {nodes.map((node) => {
        const name = localName(node, locale);
        if (editing !== 'new' && editing?.id === node.id) {
          return (
            <li key={node.id} className="py-4">
              {form}
            </li>
          );
        }
        return (
          <li key={node.id}>
            <div className="flex flex-wrap items-center justify-between gap-x-6 border-b border-foil/30 py-2.5">
              <div>
                <span className={nested ? 'text-lg' : 'font-display text-2xl'}>{name}</span>
                <span className="ms-3 text-espresso/75">
                  <bdi>{locale === 'ar' ? node.nameEn : node.nameAr}</bdi>
                </span>
              </div>
              {canWrite && (
                <div className="flex items-center gap-5">
                  <button
                    type="button"
                    aria-label={t('categories.editNamed', { name })}
                    onClick={() => setEditing(node)}
                    className="py-2 font-medium underline underline-offset-4"
                  >
                    {t('edit')}
                  </button>
                  <ConfirmDelete
                    label={t('categories.removeNamed', { name })}
                    onConfirm={() => remove(node)}
                  />
                </div>
              )}
              {problem?.id === node.id && (
                <p role="alert" className="w-full pb-2 font-medium text-burgundy">
                  {problem.text}
                </p>
              )}
            </div>
            {node.children.length > 0 && list(node.children, true)}
          </li>
        );
      })}
    </ul>
  );

  return (
    <AdminPage
      title={t('nav.categories')}
      permission="categories:read"
      action={
        canWrite &&
        editing !== 'new' && (
          <Button onClick={() => setEditing('new')}>{t('categories.add')}</Button>
        )
      }
    >
      <div className="max-w-3xl space-y-7">
        {editing === 'new' && <Sheet title={t('categories.newTitle')}>{form}</Sheet>}
        {!tree ? (
          <LoadState failed={failed} onRetry={reload} />
        ) : tree.length === 0 ? (
          <EmptyState title={t('categories.emptyTitle')} text={t('categories.emptyText')} />
        ) : (
          <Sheet>{list(tree)}</Sheet>
        )}
      </div>
    </AdminPage>
  );
}

/** The tree without one category and everything under it: where it can be moved to. */
const without = (tree: CategoryNode[], id: string | undefined): CategoryNode[] =>
  tree
    .filter((node) => node.id !== id)
    .map((node) => ({ ...node, children: without(node.children, id) }));

type FormProps = {
  /** The category to change. Leave out to add one. */
  category?: CategoryNode;
  tree: CategoryNode[];
  onSaved: () => void;
  onCancel: () => void;
};

function CategoryForm({ category, tree, onSaved, onCancel }: FormProps) {
  const t = useTranslations('Admin');
  const tForms = useTranslations('Forms');
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed' | 'duplicate'>('idle');
  // A new category's address follows its English name until someone types their own.
  const [slug, setSlug] = useState(category?.slug ?? '');
  const [ownSlug, setOwnSlug] = useState(category !== undefined);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = check(
      createCategorySchema,
      {
        nameEn: fieldText(form, 'nameEn'),
        nameAr: fieldText(form, 'nameAr'),
        slug: fieldText(form, 'slug'),
        parentId: fieldText(form, 'parentId') || null,
        sortOrder: parseCount(fieldText(form, 'sortOrder')),
      },
      form,
    );
    if (!input) return setStatus('idle');
    setStatus('saving');
    try {
      await saveCategory(input, category?.id);
      onSaved();
    } catch (error) {
      setStatus(isConflict(error) ? 'duplicate' : 'failed');
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      onInput={clearOnInput}
      className="grid items-start gap-5 sm:grid-cols-2"
    >
      <Input
        {...field('nameEn')}
        label={t('products.nameEn')}
        defaultValue={category?.nameEn}
        dir="ltr"
        lang="en"
        maxLength={120}
        onChange={(event) => !ownSlug && setSlug(toSlug(event.target.value))}
        autoFocus
        required
      />
      <Input
        {...field('nameAr')}
        label={t('products.nameAr')}
        defaultValue={category?.nameAr}
        dir="rtl"
        lang="ar"
        maxLength={120}
        required
      />
      <Select
        {...field('parentId')}
        label={t('categories.parent')}
        defaultValue={category?.parentId ?? ''}
      >
        <option value="">{t('categories.topLevel')}</option>
        <CategoryOptions nodes={without(tree, category?.id)} />
      </Select>
      <Input
        {...field('sortOrder')}
        label={t('categories.order')}
        hint={t('categories.orderHint')}
        defaultValue={String(category?.sortOrder ?? 0)}
        inputMode="numeric"
        dir="ltr"
        required
      />
      <Input
        {...field('slug')}
        label={t('products.slug')}
        hint={t('categories.slugHint')}
        value={slug}
        onChange={(event) => {
          setSlug(event.target.value);
          setOwnSlug(event.target.value !== '');
        }}
        dir="ltr"
        maxLength={120}
        required
        className="sm:col-span-2"
      />
      <p role="alert" className="font-medium text-burgundy empty:hidden sm:col-span-2">
        {status === 'duplicate' && t('categories.duplicate')}
        {status === 'failed' && t('failed')}
      </p>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? tForms('saving') : tForms('save')}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          {tForms('cancel')}
        </Button>
      </div>
    </form>
  );
}
