interface Props {
  onView: () => void
}

// A small bar above the camera button. Not a popup: nothing behind it is blocked.
export default function ResumeNudge({ onView }: Props) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-44 z-30 flex justify-center px-4" data-testid="resume-nudge">
      <div aria-live="polite" className="pointer-events-auto flex items-center gap-3 rounded-full bg-ink px-4 py-2 text-sm text-page shadow-float">
        <span>Added to your résumé.</span>
        <button type="button" data-testid="resume-nudge-view" onClick={onView} className="min-h-9 font-semibold underline">
          View it
        </button>
      </div>
    </div>
  )
}
