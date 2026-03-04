# 🌊 ByteBay

> **Status:** 🛠️ Under Active Development

**ByteBay** is a modern, high-performance cloud storage application (a Google Drive clone). It is built as a monorepo featuring a React frontend and an Express backend, orchestrated by Turborepo and powered entirely by the Bun runtime.

## 🏗️ The Tech Stack

This project uses a unified, cutting-edge toolchain designed for maximum developer velocity and type safety:

- **Runtime & Package Manager:** [Bun](https://bun.sh/)
- **Monorepo Orchestration:** [Turborepo](https://turbo.build/)
- **Frontend:** React 19 + Vite 8 (Beta) + TypeScript
- **Backend:** Express + TypeScript + Bun Native Runtime
- **Shared Packages:** Custom UI components, ESLint 9 (Flat Config), and TS Configs
- **Code Quality:** Husky and lint-staged (Prettier & ESLint strictly enforced on commit)

## 📦 Project Structure

```text
byte-bay/
├── apps/
│   ├── api/                 # Express backend API
│   └── client/              # React frontend application
├── packages/
│   ├── eslint-config/       # Shared ESLint rules
│   ├── typescript-config/   # Shared tsconfig.json blueprints
│   └── ui/                  # Shared React UI component library
└── .husky/                  # Git hooks for automated code quality checks

```

## 🚀 Getting Started

### 1. Prerequisites

Ensure you have [Bun](https://bun.sh/) installed on your machine:

```bash
curl -fsSL [https://bun.sh/install](https://bun.sh/install) | bash

```

### 2. Installation

Install all dependencies and link local workspaces from the root directory:

```bash
bun install

```

### 3. Development

Spin up both the Express API and the React Client simultaneously:

```bash
bun dev

```

- The React app will be available at `http://localhost:5173`
- The Express API will be available at `http://localhost:5001` (Note: the Vite dev server is configured to proxy `/api` requests automatically).

## 🛠️ Available Commands

Run these commands from the root directory:

| Command      | Description                                                    |
| ------------ | -------------------------------------------------------------- |
| `bun dev`    | Starts all applications in watch mode via Turborepo            |
| `bun build`  | Builds all applications and packages for production            |
| `bun lint`   | Runs ESLint across the entire monorepo (uses Turbo caching)    |
| `bun format` | Formats all supported files across the monorepo using Prettier |

## 🛡️ Git Workflow & Code Quality

This project uses **Husky** to enforce code quality standards. Every time you attempt to `git commit`, the following safety checks run automatically:

1. **lint-staged** identifies the specific files you changed.
2. **ESLint** checks those files for logic errors (and auto-fixes what it can).
3. **Prettier** ensures consistent formatting.

If any check fails, the commit is aborted to keep the repository clean.
