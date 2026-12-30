<div align="center">

# Model Bench

**Gives every AI model on your laptop the same exam, then lets you compare them blind.**

![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white) ![Ollama](https://img.shields.io/badge/Ollama-000000?style=flat-square&logo=ollama&logoColor=white)

<img src="docs/screenshot.jpg" width="860" alt="Model Bench">

</div>

Tests the AI models on this laptop against each other. It finds every model you have in Ollama, including ones you add later.

## Quick start
```bash
git clone https://github.com/jkernel2711/model-bench.git
cd model-bench
node app/server.js
```
Open http://127.0.0.1:7660.

On a Mac you can double-click **`OPEN.command`** instead. Needs macOS, Node.js and [Ollama](https://ollama.com) with at least one model. There are no packages to install.

## What it does
- **Exam**: gives each model the same questions, one model at a time, and marks the answers automatically. It also measures writing speed, reading speed, loading time and memory. Click any bubble to read the question and the answers. If the automatic mark is unfair, change it there.
- **Side by side**: sends one prompt to up to four models. In a blind test the names stay hidden until you vote. Web pages and games that models write can be run on the page.
- **Questions**: read the built-in questions and add your own, marked by text, number, JSON, a pattern, code checks or by you.

Embedding models (such as nomic-embed-text) do not write answers, so they get a small search test instead.

## Reading the results
- One exam is a small sample. A gap of one or two questions is not a real difference; adding your own questions makes it more useful.
- Answers use fixed settings (temperature 0, 8,192 tokens of context), so exams can be compared. Side by side uses temperature 0.7, so answers vary each time.
- "Memory" is what Ollama reports for the loaded model.
- Plug in the charger and close heavy apps for fair speeds.

## Safety
Everything stays on this Mac; the server accepts no other computers. Code that models write for the exam runs in a macOS sandbox with no network, no writing, no access to your files and a 5-second limit. Pages in Side by side run in a locked frame without internet.

## Folders
- `data/` your exams, votes and questions; `data/trash/` holds anything you remove
- `app/` the code, with no packages to install. Run `npm test` in there for the checks
