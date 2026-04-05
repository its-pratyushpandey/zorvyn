const { asyncHandler } = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const authService = require('../services/authService');

const createRoleSession = asyncHandler(async (req, res) => {
  const { accessToken, user } = await authService.createRoleSession(req.body);
  sendSuccess(res, 'Session created', { accessToken, user });
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.auth.userId);
  sendSuccess(res, 'User fetched', { user });
});

module.exports = {
  createRoleSession,
  me,
};
