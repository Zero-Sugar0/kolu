import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UseCasePage } from "@/components/landing/use-case-page";
import { getUseCase, USE_CASES } from "@/lib/site/use-cases";

export function generateStaticParams() {
  return USE_CASES.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getUseCase(slug);
  if (!item) {
    return { title: "Use case | Yed" };
  }
  return {
    description: item.summary,
    title: `${item.name} | Yed`,
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getUseCase(slug);
  if (!item) {
    notFound();
  }
  return <UseCasePage item={item} />;
}
