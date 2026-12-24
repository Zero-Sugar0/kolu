import { ArrowLeftIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { AuthShowcase } from "@/components/chat/auth-showcase";

import "../(site)/yed-site.css";
import "./yed-auth.css";

// Sign-in, sign-up and the related account pages share this shell: the brand
// palette and type of the public site, a quiet form column, and an obsidian
// panel with a geometric line drawing on wide screens.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="yed-site yed-auth flex min-h-dvh w-full bg-background text-foreground">
      <div className="yed-auth-form flex w-full flex-col px-6 py-6 md:px-12 md:py-10 xl:w-[560px] xl:shrink-0 2xl:w-[620px]">
        <div className="flex items-center justify-between">
          <Link
            className="yed-auth-back flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            href="/"
          >
            <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
            Back
          </Link>
          <Link
            aria-label="Yed home"
            className="flex items-center gap-2"
            href="/"
          >
            <Image
              alt=""
              className="yed-logo-mono size-6"
              height={24}
              src="/brand/yed-mono.svg"
              width={24}
            />
            <span className="yed-display text-xl leading-none">Yed</span>
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">
          <div className="yed-auth-card yed-enter flex flex-col gap-2">
            {children}
          </div>
        </div>

        <p className="text-[12px] tracking-[0.14em] text-muted-foreground uppercase">
          Yed · Business teammate
        </p>
      </div>

      <div className="hidden flex-1 p-3 pl-0 xl:block">
        <AuthShowcase />
      </div>
    </div>
  );
}
