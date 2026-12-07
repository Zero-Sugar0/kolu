import type { Metadata } from "next";
import { ProductPage } from "@/components/landing/product-page";

export const metadata: Metadata = {
  description:
    "Explore how Kolu researches the web, acts across business tools, joins meetings, handles calls and runs persistent missions.",
  title: "Product | Kolu",
};

export default function Page() {
  return <ProductPage />;
}
