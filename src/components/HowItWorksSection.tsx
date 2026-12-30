import { Rocket, ArrowDown } from "lucide-react";

const steps = [
  {
    number: 1,
    title: "Industry Problem Statement",
    description: "Industries submit their real-world problem statements through our registration portal.",
    date: "21st Dec 2026 – 20th Jan 2027",
  },
  {
    number: 2,
    title: "Screening & Shortlisting",
    description: "Problem statements are checked for clarity, completeness, and required structure.",
    date: "21st – 23rd Jan 2027",
  },
  {
    number: 3,
    title: "Intimation to Industry",
    description: "Shortlisted problem statement details are communicated to participating industries.",
    date: "24th Jan 2027",
  },
  {
    number: 4,
    title: "Open to Students",
    description: "KBT Avinyathon 2027 opens for student participation with all selected problem statements.",
    date: "25th Jan 2027",
  },
  {
    number: 5,
    title: "Solution Submission",
    description: "Student teams develop and submit their innovative solutions for the challenges.",
    date: "20th Feb 2027",
  },
  {
    number: 6,
    title: "Screening of Solutions",
    description: "Expert panel screens and evaluates the best solutions from all submissions.",
    date: "21st – 27th Feb 2027",
  },
  {
    number: 7,
    title: "Final Evaluation",
    description: "Shortlisted solutions are presented to industry experts for final evaluation.",
    date: "13th Mar 2027",
  },
  {
    number: 8,
    title: "Winner Announcement",
    description: "Winners are announced and prizes are distributed during the valedictory ceremony.",
    date: "13th Mar 2027",
  },
];

const HowItWorksSection = () => {
  return (
    <section id="process" className="py-12 bg-muted/30">
      <div className="container mx-auto px-4">
        {/* Badge */}
        <div className="text-center mb-8">
          <span className="inline-flex items-center gap-2 bg-background border border-border text-foreground px-4 py-2 rounded-full text-sm font-medium">
            <Rocket className="w-4 h-4 text-primary" />
            Process Flow
          </span>
        </div>

        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-4xl md:text-5xl font-heading font-black mb-4 text-foreground">
            KBT-AVINYATHON 2027 Process Flow
          </h2>
          <p className="text-muted-foreground text-lg">
            From problem statement submission to winner announcement
          </p>
        </div>

        {/* Keep the reading order chronological while the second row runs right to left. */}
        <div className="mx-auto grid max-w-5xl gap-x-8 gap-y-10 md:grid-cols-4">
          {steps.map((step) => {
            const winner = step.number === 8;
            const border = winner ? "border-green-500 ring-1 ring-inset ring-green-500" : step.number === 4 ? "border-primary ring-1 ring-inset ring-primary" : "border-border";
            const bottomRowOrder = ["md:order-4", "md:order-3", "md:order-2", "md:order-1"];
            const direction = step.number < 4
              ? "md:left-full md:top-1/2 md:mt-0 md:ml-4 md:-rotate-90"
              : step.number === 4 ? "" : "md:left-0 md:top-1/2 md:mt-0 md:-ml-4 md:rotate-90";

            return (
              <div
                key={step.number}
                className={`relative ${bottomRowOrder[step.number - 5] ?? ""}`}
              >
                <div className={`flex h-full flex-col rounded-2xl border bg-background p-5 shadow-lg transition-shadow duration-300 hover:shadow-xl md:px-2 lg:px-4 ${border}`}>
                  <div className={`step-badge mb-4 mx-auto text-sm ${winner ? "!bg-green-500" : ""}`}>
                    {step.number}<sup>{["st", "nd", "rd"][step.number - 1] ?? "th"}</sup>
                  </div>
                  <h3 className="text-base font-heading font-bold text-center mb-2 text-foreground">
                    {step.title}
                  </h3>
                  <p className="text-muted-foreground text-center text-xs mb-3">
                    {step.description}
                  </p>
                  <div className="mt-auto flex justify-center text-center">
                    <span className={`inline-block text-balance text-xs font-semibold px-3 py-1 rounded-full ${winner ? "bg-green-500/10 text-green-600" : "bg-primary/10 text-primary"}`}>
                      {step.date}
                    </span>
                  </div>
                </div>
                {!winner && (
                  <ArrowDown
                    aria-hidden="true"
                    strokeWidth={3}
                    className={`absolute left-1/2 top-full mt-5 size-6 -translate-x-1/2 -translate-y-1/2 text-primary ${direction}`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
