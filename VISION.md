# Fluxion Core: Vision & Strategy

## 1. The Name
**Fluxion** (from the Latin *fluxio*): The rate at which a variable quantity changes. 

In this context, **Fluxion Core** is the engine that measures and manages the velocity of development. It is the high-performance substrate for tracking the transition from conceptual "thought" to deployed "code."

## 2. Objective
To build a minimalist, keyboard-centric project management platform that serves as the primary interface for both human and AI operators. It governs the work: what should be done, and whether it is accepted. The **DevOps Control Tower (DCT)** is a separate system that governs attempts at that work.

## 3. Core Principles
* **Laminar Flow:** Project management should be friction-free. Every interaction must be fast, avoiding "turbulent" UI overhead.
* **Keyboard-First:** Speed is non-negotiable. All core functions must be accessible via command menus and shortcuts.
* **AI-Native (MCP):** Unlike legacy trackers, Fluxion is built to be "heard" and "acted upon" by cognitive entities via the Model Context Protocol.
* **Opinionated Structure:** Favoring momentum over infinite configuration.

## 4. Technical Architecture
* **Frontend:** Next.js (App Router) for a responsive, high-fidelity dashboard.
* **Persistence:** Neon (Serverless Postgres) for branched, scalable, and code-driven data management.
* **Integration:** MCP Server layer to expose project state to the Orchestrator.
* **Deployment:** Fully containerized via Docker for seamless integration into the existing node ecosystem.

## 5. Roadmap
### Phase 1: The Dashboard (Standalone)
* Implementation of the "Fluxion" UI: Issue tracking, Cycle management, and Roadmaps.
* Schema design on Neon with a focus on high-speed querying.
* Establishment of the basic Next.js architecture.

### Phase 2: The Bridge (MCP Integration)
* Development of the Fluxion MCP Server.
* Enabling cognitive entities to autonomously triage bugs, estimate effort, and update task status.

### Phase 3: The Orchestrator (Integration)
* Linking Fluxion Core with the DevOps Control Tower, which stays separate: Fluxion delegates an issue, DCT runs and reviews the attempts, and a Fluxion attestor accepts the result (Decision, 2026-11-25).
* Transforming the dashboard into the "eyes" of the Orchestrator, where automated CI/CD failures are instantly converted into actionable Fluxion issues.

---
*Fluxion Core is a module of the "Stack" cognitive architecture.*