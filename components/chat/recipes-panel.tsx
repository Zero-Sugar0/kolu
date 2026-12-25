"use client";

import { ArrowLeftIcon, SearchIcon } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RECIPE_CATEGORIES, RECIPES, type Recipe } from "@/lib/recipes/catalog";
import {
  allToolkitSlugs,
  buildRecipePrompt,
  filterRecipes,
  pageNumbers,
  paginate,
  recipeStats,
} from "@/lib/recipes/rules";
import {
  buildMissionPrompt,
  buildScheduledPrompt,
  SCHEDULE_OPTIONS,
  scheduleOption,
} from "@/lib/recipes/schedule";

// Recipes: finished workflows the agent runs end to end. Running one opens a chat and sends its
// prompt to the agent, which asks before it changes anything in a connected app.

type AppsView = "all" | "connected" | "events" | "recipes";

// The logo route returns at most 40 apps per request, so the apps are asked for in batches.
const LOGO_BATCH = 40;

const fetchLogos = async (slugs: string[]): Promise<Record<string, string>> => {
  const batches: string[][] = [];
  for (let index = 0; index < slugs.length; index += LOGO_BATCH) {
    batches.push(slugs.slice(index, index + LOGO_BATCH));
  }
  const results = await Promise.all(
    batches.map(async (batch) => {
      const response = await fetch(
        `/api/apps/logos?slugs=${encodeURIComponent(batch.join(","))}`,
        { cache: "no-store" }
      );
      return response.ok
        ? ((await response.json()) as Record<string, string>)
        : {};
    })
  );
  return Object.assign({}, ...results);
};

function AppStack({
  logos,
  recipe,
}: {
  logos: Record<string, string>;
  recipe: Recipe;
}) {
  return (
    <ul aria-label="Apps used" className="flex items-center">
      {recipe.toolkits.map((toolkit, index) => {
        const logo = logos[toolkit.slug];
        return (
          <li
            className={`flex size-8 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-background p-1.5 ${index > 0 ? "-ml-2" : ""}`}
            key={toolkit.slug}
            title={toolkit.name}
          >
            {logo ? (
              <Image
                alt={toolkit.name}
                className="size-full object-contain"
                height={20}
                src={logo}
                unoptimized
                width={20}
              />
            ) : (
              <span
                aria-hidden="true"
                className="font-semibold text-[11px] text-muted-foreground"
              >
                {toolkit.name.slice(0, 1)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function RecipesPanel({
  onNavigate,
}: {
  onNavigate: (view: AppsView) => void;
}) {
  const router = useRouter();
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const { data: logos = {} } = useSWR(`logos:${allToolkitSlugs().length}`, () =>
    fetchLogos(allToolkitSlugs())
  );
  const [openOptions, setOpenOptions] = useState<string | null>(null);

  const recipes = useMemo(
    () => filterRecipes({ category, query }),
    [category, query]
  );
  const [page, setPage] = useState(1);
  const pageData = useMemo(() => paginate(recipes, page), [recipes, page]);
  const counts = useMemo(
    () =>
      new Map(
        RECIPE_CATEGORIES.map((item) => [
          item.id,
          RECIPES.filter((recipe) => recipe.category === item.id).length,
        ])
      ),
    []
  );

  const onRunClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const { recipeId, option } = event.currentTarget.dataset;
      const recipe = RECIPES.find((item) => item.id === recipeId);
      if (!recipe) {
        return;
      }
      const schedule = option ? scheduleOption(option) : null;
      const prompt =
        option === "mission"
          ? buildMissionPrompt(recipe)
          : schedule
            ? buildScheduledPrompt(recipe, schedule)
            : buildRecipePrompt(recipe);
      router.push(`/chat?prompt=${encodeURIComponent(prompt)}`);
    },
    [router]
  );

  const onInstallClick = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      const { recipeId } = event.currentTarget.dataset;
      if (!recipeId) {
        return;
      }
      const response = await fetch("/api/recipes", {
        body: JSON.stringify({ recipeId, scheduleKind: "weekdays" }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        toast.error("Could not install that recipe.");
        return;
      }
      toast.success("Recipe installed. Manage it in Operations.");
    },
    []
  );

  const onAppsClick = useCallback(() => onNavigate("all"), [onNavigate]);

  const onViewClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const view = event.currentTarget.dataset.view as AppsView | undefined;
      if (view) {
        onNavigate(view);
      }
    },
    [onNavigate]
  );

  const onPageClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const target = Number(event.currentTarget.dataset.page);
      if (Number.isFinite(target)) {
        setPage(target);
      }
    },
    []
  );

  const onOptionsToggle = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const id = event.currentTarget.dataset.recipeId ?? "";
      setOpenOptions((current) => (current === id ? null : id));
    },
    []
  );

  const onCategoryClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      setCategory(event.currentTarget.dataset.category ?? "");
      setPage(1);
    },
    []
  );

  const onQueryChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setQuery(event.target.value);
      setPage(1);
    },
    []
  );

  return (
    <main className="h-dvh min-h-0 min-w-0 overflow-y-auto bg-background">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-3 sm:gap-6 sm:px-5 sm:py-5 lg:px-8">
        <header className="flex min-w-0 flex-col gap-3 border-b border-border/70 pb-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <button
              className="inline-flex items-center gap-1 hover:text-foreground"
              onClick={onAppsClick}
              type="button"
            >
              <ArrowLeftIcon className="size-3.5" /> Apps
            </button>
            <span aria-hidden="true">/</span>
            <span>Recipes</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
            Recipes
          </h1>
          <p className="max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
            Finished workflows the agent runs from start to finish. Run one and
            it asks before it changes anything in a connected app.
          </p>
          <div
            aria-label="Apps sections"
            className="flex w-max max-w-full gap-1 overflow-x-auto rounded-xl border border-border/70 p-1"
            role="tablist"
          >
            {(["all", "connected", "events", "recipes"] as AppsView[]).map(
              (view) => (
                <button
                  aria-selected={view === "recipes"}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${view === "recipes" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  data-view={view}
                  key={view}
                  onClick={onViewClick}
                  role="tab"
                  type="button"
                >
                  {view === "all"
                    ? "All apps"
                    : view === "connected"
                      ? "Connected"
                      : view === "events"
                        ? "Events"
                        : "Recipes"}
                </button>
              )
            )}
          </div>
        </header>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search recipes"
              className="pl-9"
              onChange={onQueryChange}
              placeholder="Search recipes"
              value={query}
            />
          </div>
          <fieldset className="flex min-w-0 gap-1.5 overflow-x-auto pb-1">
            <legend className="sr-only">Categories</legend>
            <button
              aria-pressed={category === ""}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${category === "" ? "border-foreground bg-foreground text-background" : "border-border/70 text-muted-foreground hover:text-foreground"}`}
              data-category=""
              onClick={onCategoryClick}
              type="button"
            >
              All ({RECIPES.length})
            </button>
            {RECIPE_CATEGORIES.map((item) => (
              <button
                aria-pressed={category === item.id}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${category === item.id ? "border-foreground bg-foreground text-background" : "border-border/70 text-muted-foreground hover:text-foreground"}`}
                data-category={item.id}
                key={item.id}
                onClick={onCategoryClick}
                type="button"
              >
                {item.label} ({counts.get(item.id) ?? 0})
              </button>
            ))}
          </fieldset>
        </div>

        {pageData.items.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground text-sm">
            No recipes match. Try another search.
          </p>
        ) : (
          <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pageData.items.map((recipe) => {
              const stats = recipeStats(recipe);
              const categoryLabel =
                RECIPE_CATEGORIES.find((item) => item.id === recipe.category)
                  ?.label ?? "";
              return (
                <li className="flex min-w-0" key={recipe.id}>
                  <article className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4">
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-muted-foreground uppercase tracking-wide">
                        {categoryLabel}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                        {stats.steps} steps · {stats.apps}{" "}
                        {stats.apps === 1 ? "app" : "apps"}
                      </span>
                    </div>
                    <h2 className="break-words font-medium text-sm leading-snug">
                      {recipe.title}
                    </h2>
                    <p className="line-clamp-3 break-words text-muted-foreground text-xs leading-5">
                      {recipe.summary}
                    </p>
                    <div className="mt-auto flex min-w-0 items-center justify-between gap-2 pt-1">
                      <AppStack logos={logos} recipe={recipe} />
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          aria-expanded={openOptions === recipe.id}
                          data-recipe-id={recipe.id}
                          onClick={onOptionsToggle}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          More
                        </Button>
                        <Button
                          data-recipe-id={recipe.id}
                          onClick={onInstallClick}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          Install
                        </Button>
                        <Button
                          data-option="once"
                          data-recipe-id={recipe.id}
                          onClick={onRunClick}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          Run recipe
                        </Button>
                      </div>
                    </div>
                    {openOptions === recipe.id ? (
                      <div className="flex flex-col gap-2 border-border/60 border-t pt-3">
                        <p className="text-muted-foreground text-[11px] uppercase tracking-wide">
                          Run on a schedule
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {SCHEDULE_OPTIONS.map((option) => (
                            <Button
                              data-option={option.id}
                              data-recipe-id={recipe.id}
                              key={option.id}
                              onClick={onRunClick}
                              size="sm"
                              type="button"
                              variant="outline"
                            >
                              {option.label}
                            </Button>
                          ))}
                        </div>
                        <p className="text-muted-foreground text-[11px] uppercase tracking-wide">
                          Or as a mission
                        </p>
                        <Button
                          data-option="mission"
                          data-recipe-id={recipe.id}
                          onClick={onRunClick}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          Run as a mission
                        </Button>
                      </div>
                    ) : null}
                  </article>
                </li>
              );
            })}
          </ul>
        )}
        {pageData.pageCount > 1 ? (
          <nav
            aria-label="Pages"
            className="flex min-w-0 flex-wrap items-center justify-between gap-3 pt-1"
          >
            <p className="text-muted-foreground text-xs tabular-nums">
              Showing {pageData.from}–{pageData.to} of {pageData.total}
            </p>
            <div className="flex items-center gap-1">
              <Button
                data-page={pageData.page - 1}
                disabled={pageData.page === 1}
                onClick={onPageClick}
                size="sm"
                type="button"
                variant="ghost"
              >
                Previous
              </Button>
              {pageNumbers(pageData.page, pageData.pageCount).map((number) =>
                typeof number === "string" ? (
                  <span
                    aria-hidden="true"
                    className="px-1 text-muted-foreground text-xs"
                    key={number}
                  >
                    …
                  </span>
                ) : (
                  <Button
                    aria-current={number === pageData.page ? "page" : undefined}
                    data-page={number}
                    key={number}
                    onClick={onPageClick}
                    size="sm"
                    type="button"
                    variant={number === pageData.page ? "secondary" : "ghost"}
                  >
                    {number}
                  </Button>
                )
              )}
              <Button
                data-page={pageData.page + 1}
                disabled={pageData.page === pageData.pageCount}
                onClick={onPageClick}
                size="sm"
                type="button"
                variant="ghost"
              >
                Next
              </Button>
            </div>
          </nav>
        ) : null}
      </div>
    </main>
  );
}
