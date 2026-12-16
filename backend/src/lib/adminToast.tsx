"use client";

import { toast as sonnerToast } from "sonner";

import {
  AdminToastCard,
  type AdminToastKind,
} from "@/components/admin/AdminToastCard";

type ToastCopy = {
  title: string;
  description?: string;
  durationMs?: number;
};

const DEFAULT_DURATION: Record<AdminToastKind, number> = {
  success: 3600,
  info: 4200,
  warning: 5600,
  error: 7200,
};

function show(kind: AdminToastKind, copy: ToastCopy | string) {
  const title = typeof copy === "string" ? copy : copy.title;
  const description = typeof copy === "string" ? undefined : copy.description;
  const durationMs =
    typeof copy === "string"
      ? DEFAULT_DURATION[kind]
      : (copy.durationMs ?? DEFAULT_DURATION[kind]);

  return sonnerToast.custom(
    (t) => (
      <AdminToastCard
        kind={kind}
        title={title}
        description={description}
        visible={t.visible}
        onDismiss={() => sonnerToast.dismiss(t.id)}
      />
    ),
    {
      duration: durationMs,
      // Keep one toast per kind+title so rapid double-clicks don't stack noise.
      id: `${kind}:${title}`,
    },
  );
}

/**
 * Branded admin feedback — precise copy, bottom-right stack, calm tone.
 * Use for completed mutations; keep field validation inline.
 */
export const adminToast = {
  success(copy: ToastCopy | string) {
    return show("success", copy);
  },
  error(copy: ToastCopy | string) {
    return show("error", copy);
  },
  info(copy: ToastCopy | string) {
    return show("info", copy);
  },
  warning(copy: ToastCopy | string) {
    return show("warning", copy);
  },
  dismiss(id?: string | number) {
    sonnerToast.dismiss(id);
  },
  /** Loading → success/error for async admin actions. */
  async promise<T>(
    work: Promise<T>,
    messages: {
      loading: string;
      success: string | ((value: T) => string);
      error: string | ((err: unknown) => string);
      successDescription?: string | ((value: T) => string | undefined);
      errorDescription?: string | ((err: unknown) => string | undefined);
    },
  ): Promise<T> {
    const loadingId = sonnerToast.custom(
      (t) => (
        <AdminToastCard
          kind="info"
          title={messages.loading}
          visible={t.visible}
          onDismiss={() => sonnerToast.dismiss(t.id)}
        />
      ),
      { duration: Number.POSITIVE_INFINITY, id: `loading:${messages.loading}` },
    );

    try {
      const value = await work;
      sonnerToast.dismiss(loadingId);
      const title =
        typeof messages.success === "function"
          ? messages.success(value)
          : messages.success;
      const description =
        typeof messages.successDescription === "function"
          ? messages.successDescription(value)
          : messages.successDescription;
      adminToast.success({ title, description });
      return value;
    } catch (err) {
      sonnerToast.dismiss(loadingId);
      const title =
        typeof messages.error === "function"
          ? messages.error(err)
          : messages.error;
      const description =
        typeof messages.errorDescription === "function"
          ? messages.errorDescription(err)
          : messages.errorDescription;
      adminToast.error({
        title,
        description:
          description ??
          (err instanceof Error ? err.message : "Please try again."),
      });
      throw err;
    }
  },
};
