import type { Metadata } from "next";
import { ProductPage } from "@/components/landing/product-page";

export const metadata: Metadata = {
  description:
    "How Yed captures calls, email, and meetings, turns them into work, follows the owner's approval mode, and reports what still needs a decision.",
  title: "Product | Yed",
};

export default function Page() {
  return <ProductPage />;
}
