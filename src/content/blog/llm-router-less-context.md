---
title: How an LLM router cut our context per query by about 95%
description: Replacing keyword routing and a 225KB all-tools prompt with a hierarchical LLM classifier and a lightweight MCP agent ended tool call loops and cut context by about 95%.
date: 2026-12-22
kind: engineering
tags: LLM routing, AI agents, Prompt engineering
---

This is a short story about a problem most teams building AI agents hit sooner or later: the prompt that knows everything.

At Clientell AI our agents could reach many tools across many providers through an [MCP connector platform](/blog/mcp-connector-platform-lessons). The first version of routing was simple, and it worked well enough to ship.

## Version 1: keywords and one giant prompt

Routing was keyword based. If a message mentioned "email", it went one way. If it said "ticket", another. Anything unclear fell through to a unified agent whose prompt described every capability. That unified prompt grew to about **225KB**.

Two things went wrong as usage grew:

- **Keywords are brittle.** People do not phrase requests the way your rules expect. "Did Priya get back to me about the renewal?" has no obvious keyword, but it is clearly an email question.
- **Big prompts cause loops.** With dozens of similar tools in context, the model would sometimes call a tool, get a result, and call another closely related tool, and another. Tool call loops waste time and money and confuse users.

## Version 2: route with a model, then load only what you need

We replaced keyword routing with a **hierarchical LLM classifier**:

1. A small, fast first step decides the broad intent (for example: mail, files, tickets, or general).
2. Where needed, a second step narrows it down inside that area.
3. Only then does the request go to an agent that has just the tools for that path.

For most requests that agent is a **lightweight MCP agent** that never sees the 225KB unified prompt at all.

## The result

- **About 95% less context per query.** Most requests no longer carry descriptions of tools they will never use.
- **No more tool call loops.** With a handful of relevant tools instead of dozens of lookalikes, the model stopped bouncing between them.
- **Cheaper and faster**, as a side effect of sending far fewer tokens.

## What I took away

- **Classification is cheap, context is not.** One small extra model call up front is a good trade for not shipping a huge prompt on every request.
- **Hierarchy beats a flat list.** Picking one of four areas, then one of a few tools, is easier for a model than picking one of many tools at once.
- **Loops are often a context problem.** Before adding loop detectors and retry limits, check how many similar tools the model can see.
- **Measure it.** Tracing every run (we used Langfuse) is how you notice loops and prompt bloat in the first place.

If you are building agents and your system prompt keeps growing, a router in front of it is probably the cheapest fix available. More about my work is on [my homepage](/).
