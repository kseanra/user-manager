# Practical tests

This repository is the starting point for the practical tests on
[DevFixTools](https://www.kaden.co.nz/interview/practical/). Each test lives on its own branch:

| Branch | What it holds |
| --- | --- |
| `practical/<id>-<slug>` | The task: `TASK.md` plus the project, changed for the test |
| `answer/<id>-<slug>` | One model answer: the finished code plus `ANSWER.md` |

Open `TASK.md` on your task branch first. You have **60 minutes**.

## Prerequisites

- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js 18 or later](https://nodejs.org/) (includes npm)
- Git

## Run it (Windows PowerShell; the same commands work on macOS and Linux)

```powershell
git clone -b practical/react-01-user-detail-page https://github.com/kseanra/user-manager.git
cd user-manager

# API: http://localhost:5226 (Swagger at /swagger)
dotnet run

# In a second terminal: React app at http://localhost:3000
cd frontend
npm install
npm start
```

## Run the tests

```powershell
# API tests (xUnit, run the real API in memory)
dotnet test

# React tests (Jest + React Testing Library), from the frontend folder
cd frontend
npm test -- --watchAll=false
```

A task's tests fail until you complete it. Make them pass, and keep the existing ones passing.

## Submitting

Send a zip of the repository without `node_modules`, `bin` and `obj`, or push your branch to a
fork and send the link. Add a short `NOTES.md` if you want to explain a decision.
