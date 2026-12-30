import { Link } from "react-router-dom";
import hackathonHero from "@/assets/hackathon-hero.png";
import "./HeroSection.css";

const HeroSection = () => (
  <section className="event-hero relative overflow-hidden text-white">
    <svg
      aria-hidden="true"
      className="absolute inset-0 hidden h-full w-full opacity-50 lg:block"
      viewBox="0 0 1672 550"
      preserveAspectRatio="none"
      fill="none"
      stroke="#3897e5"
      strokeWidth="1.3"
    >
      <path d="M0 58 58 0M0 150l26-26V74l44-44h66l30-30M0 204h14l41-43M0 248h22l37 37v70L7 407H0M0 436h40l54 54h47M0 468h31l48 48h113l34 34" />
      <path d="M766 63l27-27h135l36-36M784 114l60-60h100M1672 380l-50 50v54l-32 32h-102l-34 34M1672 404l-30 30v55l-42 42h-76l-19 19" />
      <circle cx="55" cy="161" r="6" />
      <circle cx="59" cy="355" r="6" />
      <circle cx="147" cy="490" r="6" />
      <circle cx="762" cy="67" r="6" />
    </svg>

    <div className="relative mx-auto grid w-[90%] max-w-[1500px] items-center gap-y-8 py-10 lg:grid-cols-[48%_52%] lg:py-[min(3.3vw,55px)]">
      <div className="mx-auto w-full max-w-[700px] lg:mx-0">
        <p className="border-l-[0.32em] border-sky-500 pl-[0.7em] text-[clamp(0.75rem,3.5vw,1.4rem)] font-semibold uppercase tracking-widest lg:text-[min(1.34vw,1.4rem)]">
          State-Level Innovation Challenge
        </p>
        <h1 className="mt-[0.25em] font-heading text-[min(8.8vw,4.4rem)] font-extrabold uppercase leading-none tracking-tight lg:text-[min(4.28vw,4.45rem)]">
          KBT Avinyathon{" "}
          <span className="block w-fit bg-gradient-to-r from-sky-400 via-indigo-300 to-fuchsia-400 bg-clip-text text-[1.28em] text-transparent">
            2027
          </span>
        </h1>
        <p className="mt-[0.25em] text-[min(5vw,2.35rem)] font-extrabold leading-tight lg:text-[min(2.25vw,2.35rem)]">
          Real challenges. Real solutions.
        </p>
        <div className="mt-[1.6em] flex flex-col gap-[1em] font-bold sm:flex-row lg:text-[min(1.32vw,1.375rem)]">
          <Link to="/submit" className="rounded-xl border-2 border-transparent bg-blue-600 px-[1.35em] py-[0.55em] text-center transition-colors hover:bg-blue-700">
            Submit Problem Statement
          </Link>
          <Link to="/#process" className="rounded-xl border-2 border-white px-[1.35em] py-[0.55em] text-center transition-colors hover:bg-white hover:text-slate-950">
            Explore the Process
          </Link>
        </div>
      </div>

      <svg viewBox="22 40 1106 609" role="img" aria-label="Students working together on a wheeled robot with two laptops" className="mx-auto w-full max-w-[700px] lg:max-w-none">
        <defs>
          <clipPath id="hero-photo">
            <path d="M170 40H1065A63 63 0 0 1 1128 103V586A63 63 0 0 1 1065 649H96Q14 649 23 569L87 114Q97 40 170 40Z" />
          </clipPath>
        </defs>
        <image href={hackathonHero} width="1165" height="676" clipPath="url(#hero-photo)" />
      </svg>
    </div>
  </section>
);

export default HeroSection;
