const express = require('express');

const { auth } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { roleSessionBody } = require('../../validations/authValidation');
const { authController } = require('../../controllers');

const router = express.Router();

/**
 * @openapi
 * /api/v1/auth/session:
 *   post:
 *     tags: [Auth]
 *     summary: Create role session (assessment mode)
 *     description: Returns a JWT session for one of the supported roles (Admin, Analyst, Viewer).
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
 *       200: { description: Session created }
 *       403: { description: User inactive }
 */
router.post('/session', validate({ body: roleSessionBody }), authController.createRoleSession);

/**
 * @openapi
 * /api/v1/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Current user
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Current user }
 *       401: { description: Unauthorized }
 */
router.get('/me', auth, authController.me);

module.exports = { authRoutes: router };
