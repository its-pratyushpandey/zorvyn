const mongoose = require('mongoose');
const { TransactionType } = require('../utils/constants');

const transactionSchema = new mongoose.Schema(
  {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: Object.values(TransactionType), required: true, index: true },
    category: { type: String, required: true, trim: true, maxlength: 50, index: true },
    date: { type: Date, required: true, index: true },
    description: { type: String, trim: true, maxlength: 300 },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

transactionSchema.index({ description: 'text', category: 'text' });

transactionSchema.index({ isDeleted: 1, date: -1 });
transactionSchema.index({ isDeleted: 1, type: 1, date: -1 });
transactionSchema.index({ isDeleted: 1, category: 1, date: -1 });

transactionSchema.index({ createdBy: 1, isDeleted: 1, date: -1 });
transactionSchema.index({ createdBy: 1, type: 1, date: -1 });
transactionSchema.index({ createdBy: 1, category: 1, date: -1 });

module.exports = {
  Transaction: mongoose.model('Transaction', transactionSchema),
};
