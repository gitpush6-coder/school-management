# Teacher Productivity Suite

**Company:** AASHA SM

## Project Overview

Teacher Productivity Suite is a single-school web application designed to help teachers create worksheets and manage student progress.

## Technology Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js
- **Language:** JavaScript
- **Package Manager:** npm
- **Planned Future Services:** Firebase Cloud Firestore, Firebase Authentication

## Folder Structure

```text
Teacher Productivity/
├── frontend/
│   ├── public/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── src/
│   │   └── server.js
│   └── package.json
├── .gitignore
└── README.md
```

## Getting Started

### 1. Frontend Setup

Install frontend dependencies:

```bash
cd frontend
npm install
```

Start the frontend development server:

```bash
npm run dev
```

### 2. Backend Setup

Install backend dependencies:

```bash
cd backend
npm install
```

Start the backend development server (with `nodemon`):

```bash
npm run dev
```

## Local Development URLs

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000`
- **Backend Health Check:** `http://localhost:5000/api/v1/health`
