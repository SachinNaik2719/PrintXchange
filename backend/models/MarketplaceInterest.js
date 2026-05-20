const mongoose = require("mongoose");

const marketplaceInterestSchema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, ref: "MarketplaceItem", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  bidAmount: { type: Number, required: true },
  contact: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("MarketplaceInterest", marketplaceInterestSchema);
