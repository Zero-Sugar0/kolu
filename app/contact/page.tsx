import type { Metadata } from "next";
import { ContactPage } from "@/components/landing/contact-page";

export const metadata: Metadata = {
  description: "Talk to the Yed team about plans, support, or partnerships.",
  title: "Contact Yed",
};

export default function Page() {
  return <ContactPage />;
}
