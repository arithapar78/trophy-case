import { useEffect } from 'react'
import { mergeGroup } from '../lib/resume'
import type { PolishDraft } from '../lib/resumePolish'
import type { Achievement } from '../lib/types'
import CloseButton from './CloseButton'

interface Props {
  draft: PolishDraft
  achievements: Achievement[]
  onChange: (draft: PolishDraft) => void
  onConfirm: () => void
  onCancel: () => void
  // Opens that achievement for editing. The review stays open underneath.
  onEditAchievement: (id: string) => void
}

// Before and after, one entry at a time. Nothing is saved or exported until
// "Use these and export". Everything here is on the phone: undoing a line
// costs nothing and calls nothing.
export default function ResumePolishReview({ draft, achievements, onChange, onConfirm, onCancel, onEditAchievement }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  const byId = new Map(achievements.map((a) => [a.id, a]))
  // Achievements the AI gave nothing safe for: the résumé uses these as written.
  const polishedIds = new Set(draft.entries.flatMap((d) => d.entry.sourceIds))
  const notPolished = achievements.filter((a) => !polishedIds.has(a.id))
  const keeping = draft.entries.filter((d) => d.use).length + (draft.useSummary ? 1 : 0)
  const small = 'min-h-11 rounded-2xl px-4 text-sm font-semibold ring-1 ring-ink/15 active:bg-ink/5'

  function setUse(index: number, use: boolean) {
    onChange({ ...draft, entries: draft.entries.map((d, i) => (i === index ? { ...d, use } : d)) })
  }

  return (
    <div className="animate-fade fixed inset-0 z-[25] flex flex-col bg-page" role="dialog" aria-modal="true" aria-label="Review your polished résumé" data-testid="polish-review">
      <div className="mx-auto flex w-full max-w-lg items-start justify-between gap-3 px-4 pt-4">
        <div>
          <h2 className="text-xl font-bold">Review the changes</h2>
          <p className="text-sm text-ink/60">Nothing changes until you tap the green button. Your achievements are never altered; this is résumé wording only.</p>
        </div>
        <CloseButton onClose={onCancel} />
      </div>

      <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto px-4 py-3">
        {draft.mock && (
          <p className="mb-3 rounded-2xl bg-accent/15 p-3 text-sm" role="status">
            <strong>MOCK polish.</strong> The AI function has no key yet, so these are samples.
          </p>
        )}

        {draft.summary && (
          <div className="mb-3 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-ink/5" data-testid="polish-summary">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Résumé summary (new)</p>
            <p className={`mt-1 text-sm ${draft.useSummary ? '' : 'text-ink/40 line-through'}`} data-testid="polish-summary-after">
              {draft.summary}
            </p>
            <button type="button" data-testid="polish-summary-toggle" onClick={() => onChange({ ...draft, useSummary: !draft.useSummary })} className={`${small} mt-2`}>
              {draft.useSummary ? 'Leave it out' : 'Use it'}
            </button>
          </div>
        )}

        <ul className="flex flex-col gap-3">
          {draft.entries.map((d, index) => {
            const sources = d.entry.sourceIds.map((id) => byId.get(id)).filter((a): a is Achievement => a !== undefined)
            const before = sources.length ? mergeGroup(sources) : undefined
            return (
              <li key={d.entry.sourceIds.join('+')} className="rounded-2xl bg-surface p-4 shadow-card ring-1 ring-ink/5" data-testid="polish-entry">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">
                  Before{sources.length > 1 ? ` (${sources.length} entries merged into one)` : ''}
                </p>
                <p className="mt-0.5 text-sm text-ink/70" data-testid="polish-before">
                  <strong>{before?.title}</strong>
                  {before?.note ? ` — ${before.note}` : ''}
                </p>
                <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink/50">{d.use ? 'After' : 'Using the original instead'}</p>
                <p className={`mt-0.5 text-sm ${d.use ? '' : 'text-ink/40 line-through'}`} data-testid="polish-after">
                  <strong>{d.entry.title}</strong>
                  {d.entry.note ? ` — ${d.entry.note}` : ''}
                  {d.entry.section ? <span className="block text-xs text-ink/50">Section: {d.entry.section}</span> : null}
                </p>
                <button type="button" data-testid="polish-undo" onClick={() => setUse(index, !d.use)} className={`${small} mt-2`}>
                  {d.use ? 'Use original' : 'Use polished'}
                </button>
              </li>
            )
          })}
        </ul>
        {notPolished.length > 0 && (
          <div className="mt-4" data-testid="polish-kept-section">
            <h3 className="text-sm font-bold">Not polished, kept as you wrote it ({notPolished.length})</h3>
            <p className="mt-0.5 text-xs text-ink/60">The AI had nothing safe to change here, so your résumé uses these exactly as they are. Tap Edit to tidy one yourself.</p>
            <ul className="mt-2 flex flex-col gap-3">
              {notPolished.map((a) => (
                <li key={a.id} className="rounded-2xl bg-ink/5 p-4 ring-1 ring-ink/10" data-testid="polish-kept">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Not polished</p>
                  <p className="mt-0.5 text-sm" data-testid="polish-kept-text">
                    <strong>{a.title}</strong>
                    {a.note ? ` — ${a.note}` : ''}
                  </p>
                  <button type="button" data-testid="polish-kept-edit" onClick={() => onEditAchievement(a.id)} className={`${small} mt-2`}>
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {draft.entries.length === 0 && !draft.summary && <p className="text-sm text-ink/60">The AI had no safe changes to suggest. Your original wording stays.</p>}
      </div>

      <div className="mx-auto flex w-full max-w-lg flex-col gap-2 border-t border-ink/10 bg-page px-4 pb-6 pt-3">
        <div className="flex gap-2">
          <button
            type="button"
            data-testid="polish-use-all"
            onClick={() => onChange({ ...draft, useSummary: draft.summary !== '', entries: draft.entries.map((d) => ({ ...d, use: true })) })}
            className={`${small} flex-1`}
          >
            Use all
          </button>
          <button type="button" data-testid="polish-cancel" onClick={onCancel} className={`${small} flex-1`}>
            Cancel
          </button>
        </div>
        <button
          type="button"
          data-testid="polish-confirm"
          onClick={onConfirm}
          className="min-h-12 rounded-2xl bg-green-700 px-4 font-semibold text-white shadow-card active:scale-[0.98]"
        >
          Use these and export ({keeping} kept)
        </button>
      </div>
    </div>
  )
}
