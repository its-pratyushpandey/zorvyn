const express = require('express');
const { auth } = require('../../middlewares/auth');
const { requireRoles } = require('../../middlewares/rbac');
const { validate } = require('../../middlewares/validate');
const {
  createUserBody,
  listUsersQuery,
  userIdParams,
  setRoleBody,
  setStatusBody,
} = require('../../validations/userValidation');
const { userController } = require('../../controllers');
const { Roles } = require('../../utils/constants');

const router = express.Router();

router.use(auth);
router.use(requireRoles(Roles.ADMIN));

/**
 * @openapi
 * /api/v1/users:
 *   post:
 *     tags: [Users]
 *     summary: Create user (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password, role]
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [Admin, Analyst, Viewer]
 *     responses:
 *       201:
 *         description: User created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: User created
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       type: object
 *                       properties:
 *                         _id: { type: string }
 *                         name: { type: string }
 *                         email: { type: string, format: email }
 *                         role: { type: string, enum: [Admin, Analyst, Viewer] }
 *                         status: { type: string, enum: [active, inactive] }
 *                         createdAt: { type: string, format: date-time }
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.post('/', validate({ body: createUserBody }), userController.createUser);

/**
 * @openapi
 * /api/v1/users:
 *   get:
 *     tags: [Users]
 *     summary: List users (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 10 }
 *       - in: query
 *         name: role
 *         schema: { type: string, enum: [Admin, Analyst, Viewer] }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [active, inactive] }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Users fetched
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Users fetched
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id: { type: string }
 *                           name: { type: string }
 *                           email: { type: string, format: email }
 *                           role: { type: string, enum: [Admin, Analyst, Viewer] }
 *                           status: { type: string, enum: [active, inactive] }
 *                           createdAt: { type: string, format: date-time }
 *                     page: { type: integer, minimum: 1 }
 *                     limit: { type: integer, minimum: 1 }
 *                     total: { type: integer, minimum: 0 }
 *                     pages: { type: integer, minimum: 0 }
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.get('/', validate({ query: listUsersQuery }), userController.listUsers);

/**
 * @openapi
 * /api/v1/users/{id}:
 *   get:
 *     tags: [Users]
 *     summary: Get user by id (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: User fetched
 *       404:
 *         description: User not found
 */
router.get('/:id', validate({ params: userIdParams }), userController.getUser);

/**
 * @openapi
 * /api/v1/users/{id}/role:
 *   patch:
 *     tags: [Users]
 *     summary: Set user role (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role]
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [Admin, Analyst, Viewer]
 *     responses:
 *       200:
 *         description: Role updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: Role updated }
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       type: object
 *                       properties:
 *                         _id: { type: string }
 *                         name: { type: string }
 *                         email: { type: string, format: email }
 *                         role: { type: string, enum: [Admin, Analyst, Viewer] }
 *                         status: { type: string, enum: [active, inactive] }
 *       404:
 *         description: User not found
 */
router.patch('/:id/role', validate({ params: userIdParams, body: setRoleBody }), userController.setRole);

/**
 * @openapi
 * /api/v1/users/{id}/status:
 *   patch:
 *     tags: [Users]
 *     summary: Set user status (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *     responses:
 *       200:
 *         description: Status updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: Status updated }
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       type: object
 *                       properties:
 *                         _id: { type: string }
 *                         name: { type: string }
 *                         email: { type: string, format: email }
 *                         role: { type: string, enum: [Admin, Analyst, Viewer] }
 *                         status: { type: string, enum: [active, inactive] }
 *       404:
 *         description: User not found
 */
router.patch('/:id/status', validate({ params: userIdParams, body: setStatusBody }), userController.setStatus);

module.exports = { userRoutes: router };
