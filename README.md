 <div align="center">

# 🐞 BugFlow
### Software Issue Tracking & Resolution Platform

**Track • Collaborate • Resolve • Deliver**

A centralized platform for managing software defects, assigning development tasks, tracking issue lifecycles, and improving team collaboration.

[![GitHub Repository](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/sailaja-19/Bugflow)
[![Frontend](https://img.shields.io/badge/Frontend-React-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Backend](https://img.shields.io/badge/Backend-Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Database](https://img.shields.io/badge/Database-PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)

</div>

---

## 📌 Overview

BugFlow is a web-based Software Issue Tracking and Resolution Platform designed to simplify the software development lifecycle.

It helps teams create projects, report bugs, assign issues to developers, collaborate through comments, manage sprints, and track issue progress from creation to closure.

## ✨ Key Features

| Module | Description |
|---|---|
| 📊 Dashboard | Overview of projects, issues and progress |
| 📁 Project Management | Create and manage projects |
| 🐞 Issue Tracking | Report, classify, prioritize and manage issues |
| 👥 User Management | Manage users and developer assignments |
| 🔄 Workflow | Track issue status throughout its lifecycle |
| 💬 Comments | Collaborate through issue discussions |
| 📎 Attachments | Upload and manage issue attachments |
| 🏃 Sprint Management | Create sprints and organize issues |
| 📈 Reports | View issue and project information |
| 🗄️ Database | View stored application data |
| 🔗 GitHub Integration | Repository connection and issue synchronization features |
| ⚙️ CI/CD | Webhook and automated workflow integration features |

## 🔄 Issue Lifecycle

```mermaid
flowchart LR
    A[Open] --> B[In Progress]
    B --> C[Testing]
    C --> D[Resolved]
    D --> E[Closed]
```

Each issue can move through the development lifecycle as work progresses.

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Development Server | Vite |
| Backend | Python |
| API | REST API |
| Database | PostgreSQL |
| Version Control | Git & GitHub |
| API Testing | Postman |
| IDE | Antigravity |

## 🏗️ Application Architecture

```mermaid
flowchart TD
    A[User] --> B[React Frontend]
    B --> C[REST API]
    C --> D[Python Backend]
    D --> E[PostgreSQL Database]
    D --> F[GitHub API Integration]
    F --> G[GitHub Repository]
```

## 🚀 Getting Started

### Prerequisites

- Python installed
- Node.js and npm installed
- PostgreSQL configured
- Git installed

### 1. Clone the Repository

```bash
git clone https://github.com/sailaja-19/Bugflow.git
```

### 2. Open the Project

```bash
cd Bugflow
```

### 3. Start the Backend

Open a terminal:

```bash
cd backend
python run.py
```

### 4. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

### 5. Open the Application

```text
http://localhost:5174
```

**Note:** Configure the required database connection and environment variables before starting the backend. Use the configuration files supplied with the project.

## 🔌 API Integration

BugFlow uses REST APIs to connect the frontend with backend services.

API responsibilities include:

- User authentication and management
- Project creation and management
- Issue creation and updates
- Workflow state management
- Sprint management
- Comments and attachments
- GitHub integration

Health endpoint used by the project:

```http
GET /api/health
```

## 🐙 GitHub Integration

The GitHub integration module is designed to support:

- Remote repository connection
- Repository authentication
- Commit and issue references
- Webhook configuration
- Automated issue lifecycle synchronization
- CI/CD workflow integration

Repository:

[github.com/sailaja-19/Bugflow](https://github.com/sailaja-19/Bugflow)

## 🧪 Example Project Workflow

<details>
<summary><strong>Click to expand – Complete issue management workflow</strong></summary>

1. Create a new project.
2. Report a software issue.
3. Assign the issue to a developer.
4. Add comments to the issue.
5. Upload relevant attachments.
6. Create a sprint.
7. Assign the issue to the sprint.
8. Update its status:

   `Open → In Progress → Testing → Resolved → Closed`

9. Refresh the application and verify saved data.

</details>

## 📂 Project Structure

```text
Bugflow/
│
├── backend/
│   ├── run.py
│   ├── tests/
│   └── ...
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── README.md
└── .gitignore
```

*The structure above is a simplified overview. Refer to the repository for the complete source tree.*

## 🔐 Security

- Keep database credentials in environment variables.
- Never commit API tokens or passwords.
- Do not expose private credentials in frontend code.
- Use secure authentication and password hashing.
- Keep `.env` files out of GitHub.

## 🎯 Project Objectives

- Centralize software issue management.
- Improve developer collaboration.
- Make issue tracking more organized.
- Improve project visibility.
- Support an efficient defect resolution workflow.
- Connect development activities with GitHub.

## 👩‍💻 Project Repository

**BugFlow – Software Issue Tracking & Resolution Platform**

[View Source Code on GitHub](https://github.com/sailaja-19/Bugflow)

---

<div align="center">

### Built with dedication 💙

**BugFlow – Track Issues. Improve Software. Deliver Better.**

</div>
