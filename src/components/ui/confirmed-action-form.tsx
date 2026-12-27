"use client";

import { useActionState } from "react";
import { unstable_rethrow } from "next/navigation";
import {
  INITIAL_SAVE_FEEDBACK,
  SaveFeedback,
  type SaveFeedbackState,
} from "@/components/account/save-feedback";

/**
 * C09 — wraps a plain `(formData) => Promise<void>` server action so the form shows a
 * backend-confirmed success message after the awaited action resolves, or a meaningful
 * failure message when it throws. Next.js redirects/not-found signals are re-thrown so
 * existing navigation behaviour is preserved. Pair with `SaveSubmitButton` for loading state.
 */
export function ConfirmedActionForm({
  action,
  successMessage = "Saved successfully",
  errorMessage = "Unable to complete this action. Refresh and try again.",
  className,
  style,
  children,
}: {
  action?: ((data: FormData) => Promise<unknown>) | undefined;
  successMessage?: string;
  errorMessage?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const [state, formAction] = useActionState(
    async (previous: SaveFeedbackState, data: FormData): Promise<SaveFeedbackState> => {
      if (!action) return previous;
      try {
        const result = await action(data);
        if (result && typeof result === "object" && ("error" in result || "saveError" in result)) {
          const raw = (result as { error?: unknown; saveError?: unknown }).error ?? (result as { saveError?: unknown }).saveError;
          if (raw) return { kind: "error", message: typeof raw === "string" && raw.length < 240 ? raw : errorMessage, id: previous.id + 1 };
        }
        return { kind: "success", message: successMessage, id: previous.id + 1 };
      } catch (error) {
        unstable_rethrow(error);
        return { kind: "error", message: errorMessage, id: previous.id + 1 };
      }
    },
    INITIAL_SAVE_FEEDBACK,
  );
  return (
    <form action={action ? formAction : undefined} className={className} style={style}>
      <SaveFeedback state={state} />
      {children}
    </form>
  );
}
