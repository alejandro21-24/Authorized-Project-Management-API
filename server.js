require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { db, User, Project, Task } = require('./database/setup');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// JWT Authentication
function userInfo(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    };
}

function createToken(user) {
    return jwt.sign(userInfo(user), process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '24h',
        algorithm: 'HS256'
    });
}

function requireAuth(req, res, next) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'No token provided'
        });
    }

    try {
        req.user = jwt.verify(
            header.substring(7),
            process.env.JWT_SECRET,
            { algorithms: ['HS256'] }
        );

        if (!['employee', 'manager', 'admin'].includes(req.user.role)) {
            return res.status(401).json({
                error: 'Invalid user role'
            });
        }

        next();
    } catch (error) {
        return res.status(401).json({
            error: error.name === 'TokenExpiredError'
                ? 'Token expired'
                : 'Invalid token'
        });
    }
}

// Manager Authorization
function requireManager(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            error: 'Authentication required'
        });
    }

    if (!['manager', 'admin'].includes(req.user.role)) {
        return res.status(403).json({
            error: 'Manager role required'
        });
    }

    next();
}

// Admin Authorization
function requireAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            error: 'Authentication required'
        });
    }

    if (req.user.role !== 'admin') {
        return res.status(403).json({
            error: 'Admin role required'
        });
    }

    next();
}

// Check project ownership and assignments
async function canViewProject(req, projectId) {
    if (req.user.role !== 'employee') {
        return true;
    }

    return Boolean(await Task.findOne({
        where: {
            projectId,
            assignedUserId: req.user.id
        }
    }));
}

// Test database connection
async function testConnection() {
    try {
        await db.authenticate();
        console.log('Connection to database established successfully.');
    } catch (error) {
        console.error('Unable to connect to the database:', error);
    }
}

testConnection();

// AUTHENTICATION ROUTES

// POST /api/register - Register new user
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const existingUser = await User.findOne({
            where: { email }
        });

        if (existingUser) {
            return res.status(400).json({
                error: 'User with this email already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            name,
            email,
            password: hashedPassword,
            role: 'employee'
        });

        res.status(201).json({
            message: 'User registered successfully',
            token: createToken(newUser),
            user: userInfo(newUser)
        });

    } catch (error) {
        console.error('Error registering user:', error);
        res.status(500).json({
            error: 'Failed to register user'
        });
    }
});

// POST /api/login - User login
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({
            where: { email }
        });

        if (!user) {
            return res.status(401).json({
                error: 'Invalid email or password'
            });
        }

        const isValidPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!isValidPassword) {
            return res.status(401).json({
                error: 'Invalid email or password'
            });
        }

        res.json({
            message: 'Login successful',
            token: createToken(user),
            user: userInfo(user)
        });

    } catch (error) {
        console.error('Error logging in user:', error);
        res.status(500).json({
            error: 'Failed to login'
        });
    }
});

// POST /api/logout - User logout
app.post('/api/logout', (req, res) => {
    res.json({
        message: 'Logout successful. Remove your token from the client.'
    });
});

// USER ROUTES

// GET /api/users/profile - Get current user profile
app.get('/api/users/profile', requireAuth, async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id, {
            attributes: ['id', 'name', 'email', 'role']
        });

        if (!user) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        res.json(user);

    } catch (error) {
        console.error('Error fetching user profile:', error);
        res.status(500).json({
            error: 'Failed to fetch user profile'
        });
    }
});

// GET /api/users - Admin only
app.get('/api/users', requireAuth, requireAdmin, async (req, res) => {
    try {
        const users = await User.findAll({
            attributes: ['id', 'name', 'email', 'role']
        });

        res.json(users);

    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({
            error: 'Failed to fetch users'
        });
    }
});

// PROJECT ROUTES

// GET /api/projects - Get projects
app.get('/api/projects', requireAuth, async (req, res) => {
    try {
        const projects = await Project.findAll({
            include: [
                {
                    model: User,
                    as: 'manager',
                    attributes: ['id', 'name', 'email', 'role']
                }
            ]
        });

        if (req.user.role === 'employee') {
            const assignments = await Task.findAll({
                where: {
                    assignedUserId: req.user.id
                },
                attributes: ['projectId']
            });

            const ids = new Set(
                assignments.map(task => task.projectId)
            );

            return res.json(
                projects.filter(project => ids.has(project.id))
            );
        }

        res.json(projects);

    } catch (error) {
        console.error('Error fetching projects:', error);
        res.status(500).json({
            error: 'Failed to fetch projects'
        });
    }
});

// GET /api/projects/:id - Get single project
app.get('/api/projects/:id', requireAuth, async (req, res) => {
    try {
        const project = await Project.findByPk(req.params.id, {
            include: [
                {
                    model: User,
                    as: 'manager',
                    attributes: ['id', 'name', 'email', 'role']
                },
                {
                    model: Task,
                    include: [
                        {
                            model: User,
                            as: 'assignedUser',
                            attributes: ['id', 'name', 'email', 'role']
                        }
                    ]
                }
            ]
        });

        if (!project) {
            return res.status(404).json({
                error: 'Project not found'
            });
        }

        if (!(await canViewProject(req, project.id))) {
            return res.status(403).json({
                error: 'Project access denied'
            });
        }

        res.json(project);

    } catch (error) {
        console.error('Error fetching project:', error);
        res.status(500).json({
            error: 'Failed to fetch project'
        });
    }
});

// POST /api/projects - Manager or Admin
app.post('/api/projects', requireAuth, requireManager, async (req, res) => {
    try {
        const {
            name,
            description,
            status = 'active'
        } = req.body;

        const newProject = await Project.create({
            name,
            description,
            status,
            managerId: req.user.id
        });

        res.status(201).json(newProject);

    } catch (error) {
        console.error('Error creating project:', error);
        res.status(500).json({
            error: 'Failed to create project'
        });
    }
});

// PUT /api/projects/:id - Manager or Admin
app.put('/api/projects/:id', requireAuth, requireManager, async (req, res) => {
    try {
        const { name, description, status } = req.body;

        const [updatedRowsCount] = await Project.update(
            { name, description, status },
            { where: { id: req.params.id } }
        );

        if (updatedRowsCount === 0) {
            return res.status(404).json({
                error: 'Project not found'
            });
        }

        const updatedProject = await Project.findByPk(req.params.id);

        res.json(updatedProject);

    } catch (error) {
        console.error('Error updating project:', error);
        res.status(500).json({
            error: 'Failed to update project'
        });
    }
});

// DELETE /api/projects/:id - Admin only
app.delete('/api/projects/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const deletedRowsCount = await Project.destroy({
            where: { id: req.params.id }
        });

        if (deletedRowsCount === 0) {
            return res.status(404).json({
                error: 'Project not found'
            });
        }

        res.json({
            message: 'Project deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting project:', error);
        res.status(500).json({
            error: 'Failed to delete project'
        });
    }
});

// TASK ROUTES

// GET /api/projects/:id/tasks - Get project tasks
app.get('/api/projects/:id/tasks', requireAuth, async (req, res) => {
    try {
        if (!(await canViewProject(req, req.params.id))) {
            return res.status(403).json({
                error: 'Project access denied'
            });
        }

        const tasks = await Task.findAll({
            where: {
                projectId: req.params.id
            },
            include: [
                {
                    model: User,
                    as: 'assignedUser',
                    attributes: ['id', 'name', 'email', 'role']
                }
            ]
        });

        res.json(tasks);

    } catch (error) {
        console.error('Error fetching tasks:', error);
        res.status(500).json({
            error: 'Failed to fetch tasks'
        });
    }
});

// POST /api/projects/:id/tasks - Manager or Admin
app.post('/api/projects/:id/tasks', requireAuth, requireManager, async (req, res) => {
    try {
        const {
            title,
            description,
            assignedUserId,
            priority = 'medium'
        } = req.body;

        const newTask = await Task.create({
            title,
            description,
            projectId: req.params.id,
            assignedUserId,
            priority,
            status: 'pending'
        });

        res.status(201).json(newTask);

    } catch (error) {
        console.error('Error creating task:', error);
        res.status(500).json({
            error: 'Failed to create task'
        });
    }
});

// PUT /api/tasks/:id - Update task
app.put('/api/tasks/:id', requireAuth, async (req, res) => {
    try {
        const task = await Task.findByPk(req.params.id);

        if (!task) {
            return res.status(404).json({
                error: 'Task not found'
            });
        }

        const {
            title,
            description,
            status,
            priority,
            assignedUserId
        } = req.body;

        if (req.user.role === 'employee') {
            if (task.assignedUserId !== req.user.id) {
                return res.status(403).json({
                    error: 'You can only update your own tasks'
                });
            }

            if (Object.keys(req.body).some(key => key !== 'status')) {
                return res.status(403).json({
                    error: 'Employees can only update task status'
                });
            }

            await task.update({ status });

        } else {
            await task.update({
                title,
                description,
                status,
                priority,
                assignedUserId
            });
        }

        res.json(task);

    } catch (error) {
        console.error('Error updating task:', error);
        res.status(500).json({
            error: 'Failed to update task'
        });
    }
});

// DELETE /api/tasks/:id - Manager or Admin
app.delete('/api/tasks/:id', requireAuth, requireManager, async (req, res) => {
    try {
        const deletedRowsCount = await Task.destroy({
            where: { id: req.params.id }
        });

        if (deletedRowsCount === 0) {
            return res.status(404).json({
                error: 'Task not found'
            });
        }

        res.json({
            message: 'Task deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting task:', error);
        res.status(500).json({
            error: 'Failed to delete task'
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port http://localhost:${PORT}`);
});