import type { Metadata } from "next";
import { ProductPage } from "@/components/landing/product-page";

export const metadata: Metadata = {
  description:
    "Explore how Yed researches the web, acts across business tools, joins meetings, handles calls and runs persistent missions.",
  title: "Product | Yed",
};

export default function Page() {
  return <ProductPage />;
}
