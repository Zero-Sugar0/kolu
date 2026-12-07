import {
  BrainCircuitIcon,
  SearchIcon,
  SparklesIcon,
  WorkflowIcon,
} from "lucide-react";
import Image from "next/image";

const capabilities = [
  { icon: BrainCircuitIcon, label: "Keeps useful context" },
  { icon: WorkflowIcon, label: "Plans the next step" },
  { icon: SearchIcon, label: "Researches with you" },
  { icon: SparklesIcon, label: "Helps get work done" },
];

export function FeaturePreview() {
  return (
    <section
      aria-labelledby="preview-title"
      className="landing-preview-section"
    >
      <div className="landing-preview-intro">
        <p className="landing-eyebrow font-mono">A teammate that keeps up</p>
        <h2 className="landing-preview-title text-balance" id="preview-title">
          From the first question to the next clear step.
        </h2>
      </div>
      <div className="landing-visual-wrap">
        <div className="landing-visual-badges">
          {capabilities.map(({ icon: Icon, label }) => (
            <span className="landing-feature-badge" key={label}>
              <Icon aria-hidden="true" size={16} strokeWidth={1.7} />
              {label}
            </span>
          ))}
        </div>
        <figure className="landing-product-frame">
          <div aria-hidden="true" className="landing-product-bar">
            <span />
            <span />
            <span />
            <p>Kolu workspace</p>
          </div>
          <Image
            alt="Kolu workspace showing conversation history and a prompt area for getting help with work."
            className="landing-product-image"
            height={900}
            priority
            src="/preview.png"
            width={1400}
          />
          <figcaption className="sr-only">
            A preview of the Kolu assistant workspace.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
