function ForgePath() {
  const steps = [
    {
      number: "01",
      title: "Requirements",
      description: "Define what needs to be built",
      status: "Completed",
    },
    {
      number: "02",
      title: "Planning",
      description: "Break the idea into engineering work",
      status: "Completed",
    },
    {
      number: "03",
      title: "Design",
      description: "Create architecture and technical decisions",
      status: "In Progress",
    },
    {
      number: "04",
      title: "Development",
      description: "Build and track implementation",
      status: "Upcoming",
    },
    {
      number: "05",
      title: "Testing",
      description: "Validate quality and reliability",
      status: "Upcoming",
    },
    {
      number: "06",
      title: "Deployment",
      description: "Release the product",
      status: "Upcoming",
    },
  ]

  return (
    <section id="how-it-works" className="relative overflow-hidden bg-slate-950 px-6 py-28 scroll-mt-16">
      {/* Background glow */}
      <div className="pointer-events-none absolute left-1/2 top-20 h-96 w-96 -translate-x-1/2 rounded-full bg-blue-600/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        {/* Section heading */}
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-blue-400">
            The Core of DevForge
          </p>

          <h2 className="text-4xl font-bold tracking-tight text-white md:text-6xl">
            Meet{" "}
            <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
              ForgePath
            </span>
          </h2>

          <p className="mt-6 text-lg leading-8 text-slate-400 md:text-xl">
            A guided engineering workflow that helps teams follow the right
            development process without skipping critical steps.
          </p>
        </div>

        {/* Main visual */}
        <div className="mt-20 overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70 shadow-2xl shadow-blue-950/20 backdrop-blur">
          {/* Fake application header */}
          <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
              </div>

              <span className="ml-3 text-sm font-medium text-slate-400">
                DevForge / ForgePath
              </span>
            </div>

            <div className="rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-400">
              Custom Workflow
            </div>
          </div>

          <div className="grid lg:grid-cols-[260px_1fr]">
            {/* Sidebar */}
            <aside className="hidden border-r border-slate-800 bg-slate-950/40 p-5 lg:block">
              <p className="mb-5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Workflow
              </p>

              <div className="space-y-2">
                {steps.map((step, index) => (
                  <div
                    key={step.number}
                    className={`rounded-xl px-4 py-3 ${
                      index === 2
                        ? "border border-blue-500/20 bg-blue-500/10"
                        : "text-slate-500"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-semibold ${
                          index === 2 ? "text-blue-400" : "text-slate-600"
                        }`}
                      >
                        {step.number}
                      </span>

                      <span
                        className={`text-sm font-medium ${
                          index === 2 ? "text-white" : "text-slate-500"
                        }`}
                      >
                        {step.title}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Custom workflow */}
              <div className="mt-8 rounded-xl border border-dashed border-slate-700 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-blue-400">✦</span>
                  <span className="text-sm font-semibold text-white">
                    Customize
                  </span>
                </div>

                <p className="text-xs leading-5 text-slate-500">
                  Adapt ForgePath to your team's engineering process.
                </p>
              </div>
            </aside>

            {/* Workflow content */}
            <div className="p-6 md:p-10">
              <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <p className="text-sm text-slate-500">Project workflow</p>
                  <h3 className="mt-1 text-2xl font-semibold text-white">
                    Build a production-ready application
                  </h3>
                </div>

                <div className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  <span className="text-xs font-medium text-emerald-400">
                    Workflow Active
                  </span>
                </div>
              </div>

              {/* Progress */}
              <div className="mb-10">
                <div className="mb-3 flex justify-between text-xs">
                  <span className="text-slate-500">
                    Engineering progress
                  </span>
                  <span className="font-medium text-blue-400">42%</span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full w-[42%] rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" />
                </div>
              </div>

              {/* Steps */}
              <div className="relative">
                {/* Connecting line */}
                <div className="absolute left-[19px] top-8 hidden h-[calc(100%-60px)] w-px bg-gradient-to-b from-blue-500 via-cyan-400 to-slate-800 md:block" />

                <div className="space-y-5">
                  {steps.map((step, index) => (
                    <div
                      key={step.number}
                      className={`relative flex gap-5 rounded-2xl border p-5 transition-all ${
                        index === 2
                          ? "border-blue-500/40 bg-blue-500/[0.07] shadow-lg shadow-blue-950/20"
                          : "border-slate-800 bg-slate-950/40"
                      }`}
                    >
                      {/* Number */}
                      <div
                        className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          index < 2
                            ? "bg-emerald-500/15 text-emerald-400"
                            : index === 2
                              ? "bg-blue-500 text-white shadow-lg shadow-blue-500/30"
                              : "bg-slate-800 text-slate-500"
                        }`}
                      >
                        {index < 2 ? "✓" : step.number}
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col justify-between gap-2 sm:flex-row">
                          <div>
                            <h4 className="font-semibold text-white">
                              {step.title}
                            </h4>

                            <p className="mt-1 text-sm text-slate-500">
                              {step.description}
                            </p>
                          </div>

                          <span
                            className={`self-start rounded-full px-3 py-1 text-xs font-medium ${
                              index < 2
                                ? "bg-emerald-500/10 text-emerald-400"
                                : index === 2
                                  ? "bg-blue-500/10 text-blue-400"
                                  : "bg-slate-800 text-slate-500"
                            }`}
                          >
                            {step.status}
                          </span>
                        </div>

                        {/* AI guidance */}
                        {index === 2 && (
                          <div className="mt-4 flex items-start gap-3 rounded-xl border border-blue-500/20 bg-slate-950/60 p-4">
                            <div className="mt-0.5 text-blue-400">✦</div>

                            <div>
                              <p className="text-xs font-semibold text-blue-400">
                                ForgePath Guidance
                              </p>

                              <p className="mt-1 text-xs leading-5 text-slate-400">
                                Have you documented the key architectural
                                decisions before moving to development?
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom value cards */}
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
            <div className="mb-4 text-2xl">⚙️</div>
            <h3 className="font-semibold text-white">
              Create Custom Workflows
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Build workflows that match the way your organization actually
              develops software.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
            <div className="mb-4 text-2xl">🧭</div>
            <h3 className="font-semibold text-white">
              Never Lose the Process
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              ForgePath keeps teams aware of the next engineering step and
              outstanding work.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
            <div className="mb-4 text-2xl">✦</div>
            <h3 className="font-semibold text-white">
              Intelligent Guidance
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Context-aware prompts help developers and teams make better
              engineering decisions.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default ForgePath