const bcrypt = require('bcryptjs');

const hashPassword = async (plainPassword) => {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plainPassword, salt);
};

const verifyPassword = async (plainPassword, passwordHash) => bcrypt.compare(plainPassword, passwordHash);

module.exports = {
  hashPassword,
  verifyPassword,
};
