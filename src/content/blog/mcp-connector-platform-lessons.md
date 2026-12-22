---
title: What building an MCP connector platform for 1,000+ organizations taught me
description: Lessons from building a multi tenant Model Context Protocol (MCP) platform that lets AI agents work across Gmail, Outlook, Drive, SharePoint, Teams, Dropbox and Jira.
date: 2026-12-22
kind: engineering
tags: MCP, AI agents, Backend
---

Before my current role, I was a founding engineer at Clientell AI. One of the main things I built there was a multi tenant **Model Context Protocol (MCP)** connector platform: the layer that lets an AI agent work inside a company's own tools.

By the time I left it served more than 1,000 organizations and ran over 2,000 agent executions a day, across nine providers including Gmail, Outlook, Calendar, Drive, SharePoint, Teams, Dropbox and Jira. These are the lessons I would give anyone building something similar.

## What MCP actually solves

An agent is only as useful as the tools it can reach. Without a standard, every model and every tool needs its own glue code. MCP gives you one protocol: a server exposes tools and resources, and any MCP client (the agent) can discover and call them.

That sounds like plumbing, and it is. But it moves the hard problem. Once connecting a tool is easy, the hard questions become: whose data is this, how fast is it, and what happens when it fails?

## Lesson 1: multi tenancy is the product

In a demo there is one user and one Google account. In production there are thousands of organizations, each with its own tokens, scopes and admins who can revoke access at any time.

The practical rules I ended up with:

- Every tool call carries the tenant and user it acts for. Nothing is global.
- Credentials are looked up per call and never live in the prompt.
- Revoked or expired access is an expected state, not an exception. The agent gets a clear "you need to reconnect Drive" result instead of a stack trace.

## Lesson 2: fan out in parallel, merge once

A question like "find the Q3 contract and its Jira ticket" touches several providers. Calling them one after another makes the agent feel slow. So queries fan out to the relevant providers **in parallel** and the results merge back into one answer.

The trick is deciding which providers are relevant before calling them. Calling all nine for every question wastes time and money, which leads to the next lesson.

## Lesson 3: context is your most expensive resource

The easiest way to give an agent many tools is to put every tool description into one big prompt. It works until it does not: the prompt gets huge, the model gets confused, and you start seeing tool call loops.

We replaced keyword routing with a hierarchical LLM classifier that picks the right path first, and a lightweight MCP agent that skips a 225KB unified prompt. That cut context per query by about 95% and ended the loops. I wrote that story up separately: [how an LLM router cut context per query by about 95%](/blog/llm-router-less-context).

## Lesson 4: async or it falls over

Agent workflows are long and spiky. Running them synchronously inside web requests ties up workers and makes latency unpredictable. Moving execution onto Redis queues, with connection pools tuned per worker across 11 Uvicorn workers, took p95 latency from about 900 ms to 250 ms and raised throughput by 45%.

## Lesson 5: you cannot fix what you cannot see

LLM systems fail in quiet ways: a wrong tool, a half answer, a slow provider. We traced every agent run with Langfuse and sent incident alerts to Slack, which made incident response about 30% faster. Four of our services also went through Salesforce CASA security certification, which forces you to be honest about where data flows.

## The short version

If you are building agent tooling:

1. Treat tenancy and credentials as the core design, not an add-on.
2. Route first, then call tools, in parallel.
3. Budget context like you budget money.
4. Put long work on queues.
5. Trace everything.

This is the same mindset I bring to backend work generally: the agent is a production system. More about my work is on [my homepage](/), and if you want to talk about agent platforms, [get in touch](/#contact).
