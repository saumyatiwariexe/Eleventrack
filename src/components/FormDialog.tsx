import { useState } from "react";
import { Modal } from "./UI";
export interface Field {
  key: string;
  label: string;
  type?:
    | "text"
    | "number"
    | "date"
    | "select"
    | "textarea"
    | "checkbox"
    | "datetime-local"
    | "url";
  options?:
    | { value: string; label: string }[]
    | ((values: Record<string, unknown>) => { value: string; label: string }[]);
  required?: boolean;
  min?: number;
  max?: number;
  hint?: string;
  nullable?: boolean;
  /** Hidden under "More details" so the quick path stays short. */
  advanced?: boolean;
}
export function FormDialog({
  title,
  fields,
  initial,
  onSave,
  onClose,
  saveLabel,
  onDelete,
}: {
  title: string;
  fields: Field[];
  initial: Record<string, unknown>;
  onSave: (value: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
  saveLabel: string;
  onDelete?: () => void;
}) {
  const [values, setValues] = useState(initial),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [showMore, setShowMore] = useState(false);
  const set = (field: Field, value: string | boolean) =>
    setValues((old) => {
      const nextValue =
        field.type === "number"
          ? value === "" && field.nullable
            ? null
            : Number(value)
          : value === "" && field.nullable
            ? null
            : value;
      const next = { ...old, [field.key]: nextValue };
      if (field.key === "subject_id" && "chapter_id" in next) {
        const chapterField = fields.find((f) => f.key === "chapter_id");
        const opts =
          typeof chapterField?.options === "function"
            ? chapterField.options(next)
            : chapterField?.options;
        if (
          next.chapter_id &&
          opts &&
          !opts.some((o) => o.value === String(next.chapter_id))
        ) {
          next.chapter_id = chapterField?.nullable ? null : "";
        }
      }
      return next;
    });
  const renderField = (f: Field) => (
    <label
      className={f.type === "textarea" ? "field wide" : "field"}
      key={f.key}
    >
      <span>
        {f.label}
        {f.required && <span className="required"> *</span>}
      </span>
      {f.type === "select" ? (
        <select
          aria-label={f.label}
          value={String(values[f.key] ?? "")}
          required={f.required}
          onChange={(e) => set(f, e.target.value)}
        >
          {(typeof f.options === "function"
            ? f.options(values)
            : f.options
          )?.map((o) => (
            <option value={o.value} key={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : f.type === "textarea" ? (
        <textarea
          aria-label={f.label}
          rows={3}
          value={String(values[f.key] ?? "")}
          onChange={(e) => set(f, e.target.value)}
        />
      ) : f.type === "checkbox" ? (
        <input
          aria-label={f.label}
          type="checkbox"
          checked={Boolean(values[f.key])}
          onChange={(e) => set(f, e.target.checked)}
        />
      ) : (
        <input
          aria-label={f.label}
          type={f.type ?? "text"}
          required={f.required}
          min={f.min}
          max={f.max}
          step={f.type === "number" ? "any" : undefined}
          maxLength={f.type === "number" ? undefined : 4000}
          value={String(values[f.key] ?? "")}
          onChange={(e) => set(f, e.target.value)}
        />
      )}{" "}
      {f.hint && <small>{f.hint}</small>}
    </label>
  );
  const basic = fields.filter((f) => !f.advanced);
  const advanced = fields.filter((f) => f.advanced);
  return (
    <Modal
      title={title}
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setPending(true);
          try {
            await onSave(values);
            onClose();
          } catch (e) {
            setError((e as Error).message);
            setShowMore(true);
          } finally {
            setPending(false);
          }
        }}
      >
        <div className="form-grid">{basic.map(renderField)}</div>
        {advanced.length > 0 && (
          <details
            className="more-details"
            open={showMore}
            onToggle={(e) => setShowMore((e.target as HTMLDetailsElement).open)}
          >
            <summary>
              More details <span>(optional, {advanced.length})</span>
            </summary>
            <div className="form-grid">{advanced.map(renderField)}</div>
          </details>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          {onDelete && (
            <button
              type="button"
              className="text-button danger-text delete-action"
              disabled={pending}
              onClick={onDelete}
            >
              Delete record
            </button>
          )}
          <button
            type="button"
            className="button"
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </button>
          <button className="button primary" disabled={pending}>
            {pending ? "Saving…" : saveLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export const options = (values: string[]) =>
  values.map((value) => ({ value, label: value }));
