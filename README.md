# TaskMasterPro

TaskMasterPro is a modern task management project, built with **React** for the frontend and **Node.js/Express** for the backend. This repository serves as a **code demonstration** and is not hosted online. It's ideal for exploring the project structure and logic.

---

## 🚀 Features

- Create, edit, and delete tasks
- Organize tasks by category/status
- Backend system with Node.js/Express for managing data
- Prepared for database connection (Prisma, PostgreSQL, or MongoDB)

> ⚠️ To run the backend locally, you need to configure the `DATABASE_URL` environment variable and have a database provisioned. The project works visually without the backend, but API routes require a database to function.

---

## 📂 Project Structure

/client # React frontend
/server # Node.js/Express backend
/dist/public # Production build output of frontend

> The backend is included only for reference and learning purposes, showing how to organize APIs effectively.

---

## 🛠️ Getting Started

Clone the repository:

```bash
git clone git@github.com:Ark-Alvarenga/TaskMasterPro.git
cd TaskMasterPro
```

Install dependencies:

```bash
npm install
```

Run the frontend development server:

```bash

npm run dev
```

Frontend available at: http://localhost:3000
Backend (if configured) runs on port 5000

🌐 Deployment
This repository is primarily for code demonstration. Deployment requires backend configuration. For frontend-only testing, you can build and serve the frontend:

```bash
npm run build
npm start
```

📫 Contact
GitHub: https://github.com/Ark-Alvarenga

LinkedIn: https://www.linkedin.com/in/archimedes-alvarenga/

Email: ark.alvarenga@gmail.com

📄 License
This project is licensed under the MIT License. See the LICENSE file for details.

© 2025 Archimedes Alvarenga
