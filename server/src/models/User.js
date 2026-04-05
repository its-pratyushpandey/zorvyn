const mongoose = require('mongoose');
const { Roles, UserStatus } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(Roles), default: Roles.VIEWER, index: true },
    status: { type: String, enum: Object.values(UserStatus), default: UserStatus.ACTIVE, index: true },
  },
  { timestamps: true }
);

const transform = (_doc, ret) => {
  delete ret.passwordHash;
  delete ret.__v;
  return ret;
};

userSchema.set('toJSON', { transform });
userSchema.set('toObject', { transform });

module.exports = {
  User: mongoose.model('User', userSchema),
};
