# BigQuery Release Notes Tracker & Share Tool 🚀

A premium, modern web application built with Python Flask and vanilla HTML, CSS, and JavaScript. It fetches the official Google Cloud BigQuery Release Notes feed, parses it dynamically into individual updates, allows searching/filtering, and provides a custom composer to edit and share updates on X (Twitter).

![App Demo](static/css/style.css) *(Note: Placeholder representation, launch the application to view the full glassmorphic UI)*

## Features 🌟

- **Live Parsing**: Automatically fetches and parses Google Cloud's BigQuery Atom feed.
- **Granular Updates**: Splits entries by daily updates into individual cards (Features, Changes, Issues, Deprecated).
- **Interactive Filtering**: Real-time filtering by update type with dynamic count badges.
- **Powerful Search**: Instant search through update descriptions and dates with text highlighting.
- **X (Twitter) Integration**: One-click sharing using a custom-built modal composer:
  - Pre-composes a tweet representing the selected update.
  - Implements **exact Twitter character counting rules** (recognizing any URL as exactly 23 characters).
  - Features an interactive circular SVG progress ring and color-coded status alerts.
- **Performance & Cache**: Implements an in-memory caching mechanism (5-minute TTL) to prevent rate limits and ensure instant page loads, with a force-refresh capability.
- **Premium Glassmorphic Design**: Clean developer-centric styling with Outfit & Plus Jakarta Sans typography, radial glows, dark-mode styling, and smooth transition animations.

## Tech Stack 🛠️

- **Backend**: Python 3 (Flask, Requests)
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (custom variables, grid, flexbox, glassmorphic blur), Vanilla JavaScript (ES6)
- **Icons**: Lucide Icons CDN

## Getting Started 💻

### Prerequisites

Ensure you have [uv](https://github.com/astral-sh/uv) or Python 3 installed.

### Setup and Running with `uv` (Recommended)

1. Clone or copy this repository.
2. Run the application:
   ```bash
   uv run python app.py
   ```
3. Open your browser and navigate to `http://127.0.0.1:5000`.

### Setup and Running with standard Python `pip`

1. Create a virtual environment:
   ```bash
   python -m venv .venv
   ```
2. Activate the virtual environment:
   - **Windows (CMD/PowerShell)**: `.venv\Scripts\activate`
   - **macOS/Linux**: `source .venv/bin/activate`
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the app:
   ```bash
   python app.py
   ```
5. Open your browser and navigate to `http://127.0.0.1:5000`.

## GitHub Deployment Guide 📦

If you are pushing this code to your GitHub account (`Jilsath`):

1. **Create the Repository**:
   Go to [github.com/new](https://github.com/new) and create a repository named `antigravity-event-talks-app`. **Do not** initialize it with a README, `.gitignore`, or license.
   
2. **Push the Code**:
   Since password authentication is deprecated on GitHub, you must use a **Personal Access Token (PAT)** or authenticate via your local terminal. Run the following command in your terminal:
   ```bash
   git push -u origin main
   ```
   *If prompted, sign in via your web browser or enter your GitHub Personal Access Token (PAT).*
