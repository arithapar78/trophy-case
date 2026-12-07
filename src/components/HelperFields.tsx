// The small inputs the Helper intake is built from. Every control is at least
// 44 px tall so a thumb can hit it.

import type { ReactNode } from 'react'
import type { Option } from '../lib/helperOptions'

export const inputClass = 'min-h-11 w-full rounded-xl bg-surface px-3 text-base font-normal ring-1 ring-ink/15'

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      {children}
      {hint && !error && <span className="text-xs font-normal text-ink/60">{hint}</span>}
      {error && (
        <span className="text-sm font-normal text-red-600" role="alert">
          {error}
        </span>
      )}
    </label>
  )
}

export function TextInput({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  inputMode,
  list,
  placeholder,
}: {
  id: string
  label: string
  value: unknown
  onChange: (value: string) => void
  error?: string
  hint?: string
  inputMode?: 'numeric' | 'decimal' | 'text'
  list?: string
  placeholder?: string
}) {
  return (
    <Field label={label} hint={hint} error={error}>
      <input
        type="text"
        inputMode={inputMode}
        list={list}
        placeholder={placeholder}
        value={value === undefined || value === null ? '' : String(value)}
        data-testid={`helper-${id}`}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        aria-invalid={error ? true : undefined}
      />
    </Field>
  )
}

const chip = (selected: boolean) =>
  `min-h-11 rounded-full px-4 text-sm font-medium ring-1 transition-colors ${
    selected ? 'bg-accent text-white ring-accent' : 'bg-surface text-ink ring-ink/20 active:bg-ink/5'
  }`

// Pick one. Tapping the chosen one again clears it, because every answer can be skipped.
export function ChoiceGroup<T extends string>({
  id,
  label,
  options,
  value,
  onChange,
  error,
}: {
  id: string
  label: string
  options: Option<T>[]
  value: unknown
  onChange: (value: T | undefined) => void
  error?: string
}) {
  return (
    <fieldset className="flex flex-col gap-2" data-testid={`helper-${id}`}>
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            data-testid={`helper-${id}-${option.value}`}
            onClick={() => onChange(value === option.value ? undefined : option.value)}
            className={chip(value === option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {error && (
        <span className="text-sm text-red-600" role="alert">
          {error}
        </span>
      )}
    </fieldset>
  )
}

// Pick several, up to a limit.
export function MultiChoice<T extends string>({
  id,
  label,
  options,
  value,
  max,
  onChange,
  error,
}: {
  id: string
  label: string
  options: Option<T>[]
  value: unknown
  max: number
  onChange: (value: T[]) => void
  error?: string
}) {
  const chosen = Array.isArray(value) ? (value as T[]) : []
  return (
    <fieldset className="flex flex-col gap-2" data-testid={`helper-${id}`}>
      <legend className="mb-1 text-sm font-medium">
        {label} <span className="font-normal text-ink/60">(up to {max})</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = chosen.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              data-testid={`helper-${id}-${option.value}`}
              onClick={() => onChange(on ? chosen.filter((x) => x !== option.value) : [...chosen, option.value])}
              className={chip(on)}
            >
              {option.label}
            </button>
          )
        })}
      </div>
      {error && (
        <span className="text-sm text-red-600" role="alert">
          {error}
        </span>
      )}
    </fieldset>
  )
}

export function PrimaryButton({ children, onClick, disabled, testId }: { children: ReactNode; onClick: () => void; disabled?: boolean; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className="min-h-12 flex-1 rounded-2xl bg-accent px-4 font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
    >
      {children}
    </button>
  )
}

export function QuietButton({ children, onClick, testId }: { children: ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} className="min-h-12 rounded-2xl px-4 font-medium text-ink/70 ring-1 ring-ink/15 active:bg-ink/5">
      {children}
    </button>
  )
}
