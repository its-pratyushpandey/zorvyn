const { asyncHandler } = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { userService } = require('../services');

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body);
  sendSuccess(res, 'User created', { user }, 201);
});

const listUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  sendSuccess(res, 'Users fetched', result);
});

const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  sendSuccess(res, 'User fetched', { user });
});

const setRole = asyncHandler(async (req, res) => {
  const user = await userService.setUserRole(req.params.id, req.body.role);
  sendSuccess(res, 'Role updated', { user });
});

const setStatus = asyncHandler(async (req, res) => {
  const user = await userService.setUserStatus(req.params.id, req.body.status);
  sendSuccess(res, 'Status updated', { user });
});

module.exports = {
  createUser,
  listUsers,
  getUser,
  setRole,
  setStatus,
};
