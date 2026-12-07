// The High School Helper tab. Step (a) of Phase 20 only adds the tab itself;
// the popup, the college data and the intake arrive in the next steps.
export default function HelperView() {
  return (
    <div className="flex flex-col gap-3" data-testid="helper-view">
      <h2 className="text-lg font-semibold">High School Helper (beta)</h2>
      <div className="rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/10">
        <p className="text-sm font-medium">Coming together step by step</p>
        <p className="mt-1 text-sm opacity-70">
          This is where your college list, what to work on next, and a plan for each year of high school will live.
        </p>
      </div>
    </div>
  )
}
