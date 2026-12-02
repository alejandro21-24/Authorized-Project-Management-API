# Assignment #9: Company Project Management API

A RESTful API for managing company projects and tasks with JWT authentication and role-based access control.

## Technologies Used

- Node.js
- Express.js
- SQLite
- Sequelize
- JSON Web Tokens (JWT)
- bcryptjs
- Postman

## Setup Instructions

1. Clone the repository.
2. Install dependencies: `npm install`
3. Create a `.env` file with the following variables:

```env
DB_NAME=task_management.db
DB_TYPE=sqlite
NODE_ENV=development
PORT=3000
JWT_SECRET=your_secure_secret_key
JWT_EXPIRES_IN=24h
```

4. Setup the database: `npm run setup`
5. Seed the database: `npm run seed`
6. Start the server: `npm start`

The server runs at `http://localhost:3000`.

## Current Status

The API implements JWT authentication and role-based authorization.

### Completed Features

- [x] Added role field to User model
- [x] Replaced session authentication with JWT tokens
- [x] Implemented secure password hashing
- [x] Created role-based middleware functions
- [x] Protected endpoints with appropriate role restrictions
- [x] Tested authorization flows using Postman
- [x] Implemented 401 and 403 error responses

## API Endpoints

### Authentication

- `POST /api/register` - Register a new employee
- `POST /api/login` - Authenticate and receive a JWT
- `POST /api/logout` - Log out by discarding the client token

### Users

- `GET /api/users/profile` - Get current user profile
- `GET /api/users` - Get all users (Admin only)

### Projects

- `GET /api/projects` - List accessible projects
- `GET /api/projects/:id` - Get a single accessible project
- `POST /api/projects` - Create project (Manager/Admin)
- `PUT /api/projects/:id` - Update project (Manager/Admin)
- `DELETE /api/projects/:id` - Delete project (Admin only)

### Tasks

- `GET /api/projects/:id/tasks` - List tasks for an accessible project
- `POST /api/projects/:id/tasks` - Create task (Manager/Admin)
- `PUT /api/tasks/:id` - Update task according to role permissions
- `DELETE /api/tasks/:id` - Delete task (Manager/Admin)

## Sample Users

| Email | Role | Test Password |
|---|---|---|
| john@company.com | Employee | password123 |
| sarah@company.com | Manager | password123 |
| mike@company.com | Admin | password123 |

These accounts are intended for local development and testing only.

## Role Permissions

- **Employee:** View assigned projects and update the status of their own tasks.
- **Manager:** View, create, and edit projects, assign tasks, and manage tasks.
- **Admin:** Full access to project and task operations, view users, and delete projects.

## Authentication

Protected endpoints require a valid JWT in the Authorization header:

```text
Authorization: Bearer YOUR_TOKEN
```

## Testing

Authorization was tested using Postman with Employee, Manager, and Admin accounts.

Tests included:

- Successful user login
- Employee project access
- Employee restrictions on project creation
- Manager project and task creation
- Manager restrictions on user management
- Admin user access and project deletion
- Employee task ownership restrictions
- Invalid JWT tokens
- Missing JWT tokens

## HTTP Status Codes

- `200 OK` - Successful request
- `201 Created` - Resource created successfully
- `400 Bad Request` - Invalid request
- `401 Unauthorized` - Missing or invalid authentication
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `500 Internal Server Error` - Server error

## Security Features

- Password hashing with bcryptjs
- JWT authentication with token expiration
- Role-based access control
- Task ownership validation
- Protected API endpoints
- Environment variables for secret keys

## Conclusion

This project demonstrates secure REST API development using JWT authentication, database relationships, and role-based authorization.
