---
name: reach
description: >-
  Reach is a catalog of data tools beside the tools Kolu already has. Use it
  to discover, inspect, and run an endpoint for research the current tools do
  not cover: web data, companies, people, reviews, prices, and social posts.
  Do not use Reach when an existing tool already does the job.
---

# Reach

Reach adds a catalog. It does not replace Forge, the browser, meetings, calls, or any tool already on the agent.

Search, read the schema and price, then run. An empty result from one endpoint is not proof the data is missing. Discover again and try another fit before leaving a value blank.

## Order

1. **reachDiscover** — say what you need in a few words. Keep every match that could answer it.
2. **reachInspect** — read `input`, price, and notes for the provider and endpoint you picked. Do not guess parameters.
3. **reachRun** — send only the input the schema asks for. The listed unit price has to be at or under `maxCostUsd` (default $0.50). A run that is still going returns a `runId`.
4. **reachRunStatus** — read that run. Do not run it again to check. Use the output only when status is completed, the provider response is 2xx, and the fields you need are present.

There is no balance tool. `costUsd` on a run is twice the provider price and spends included catalog credit. It is not a card charge. If the credit is used up, the call is refused. Tell the owner to look at the usage page. Do not guess how much credit is left.

## Do not spend it twice

If Kolu already has a tool for the job, use that tool. Reach is for the gap. Tell the owner the cost when a run bills.

## A research pass

For a competitor report, discover each piece on its own: the company, its competitors, pricing, features, and recent public posts. Inspect before every run. Keep figures from the catalog separate from your own recommendations. Do not invent a price, feature, or post the catalog did not return.
