const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema(
  {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, required: true, trim: true, maxlength: 50 },
    categoryKey: { type: String, required: true, trim: true, lowercase: true, maxlength: 50, index: true },
    monthStart: { type: Date, required: true, index: true },
    limitAmount: { type: Number, required: true, min: 0.01 },
    notes: { type: String, trim: true, maxlength: 300 },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

budgetSchema.index({ isDeleted: 1, monthStart: -1 });
budgetSchema.index({ isDeleted: 1, monthStart: -1, category: 1 });
budgetSchema.index({ isDeleted: 1, categoryKey: 1, monthStart: -1 });
budgetSchema.index({ monthStart: 1, categoryKey: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

module.exports = {
  Budget: mongoose.model('Budget', budgetSchema),
};
