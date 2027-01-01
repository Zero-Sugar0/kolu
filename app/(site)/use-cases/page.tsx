import type { Metadata } from "next";
import { UseCasesIndex } from "@/components/landing/use-cases-index";

export const metadata: Metadata = {
  description:
    "See a day with Yed in an HVAC company, dental practice, agency, and seven other businesses, using only features that exist today.",
  title: "Use cases | Yed",
};

export default function Page() {
  return <UseCasesIndex />;
}
