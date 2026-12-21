/** Three steps in one row: equal columns, a quiet step number, a 20px title. */
export function HowItWorks({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="grid gap-8 md:grid-cols-3 md:gap-6">
      {steps.map((step, i) => (
        <li key={step.title} className="border-t-2 border-accent pt-6">
          <span className="num text-sm font-semibold text-accent">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h3 className="mt-2 text-xl font-semibold text-ink">{step.title}</h3>
          <p className="mt-2 text-ink/80">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
