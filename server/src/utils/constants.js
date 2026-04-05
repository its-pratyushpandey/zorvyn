const Roles = Object.freeze({
  ADMIN: 'Admin',
  ANALYST: 'Analyst',
  VIEWER: 'Viewer',
});

const UserStatus = Object.freeze({
  ACTIVE: 'active',
  INACTIVE: 'inactive',
});

const TransactionType = Object.freeze({
  INCOME: 'income',
  EXPENSE: 'expense',
});

module.exports = {
  Roles,
  UserStatus,
  TransactionType,
};
