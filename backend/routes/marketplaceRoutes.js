const express = require("express");
const router = express.Router();
const MarketplaceItem = require("../models/MarketplaceItem");
const MarketplaceInterest = require("../models/MarketplaceInterest");
const auth = require("../middlewares/auth");

// Get all items (except the ones owned by the logged-in user)
router.get("/", auth, async (req, res) => {
  try {
    const items = await MarketplaceItem.find({ user: { $ne: req.user.id } })
      .populate("user", "name email");
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch items" });
  }
});

// Add new item (user must be logged in)
router.post("/", auth, async (req, res) => {
  try {
    const { title, price, description } = req.body;
    if (!title || !price) {
      return res.status(400).json({ message: "Title and price are required" });
    }

    const newItem = new MarketplaceItem({
      title,
      price,
      description,
      user: req.user.id,
    });
    await newItem.save();
    res.status(201).json(newItem);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add item" });
  }
});

// Express interest in an item
router.post("/:itemId/interested", auth, async (req, res) => {
  try {
    const { bidAmount, contact } = req.body;
    const { itemId } = req.params;

    if (!bidAmount || !contact) {
      return res.status(400).json({ message: "Bid amount and contact are required" });
    }

    const newInterest = new MarketplaceInterest({
      item: itemId,
      user: req.user.id,
      bidAmount,
      contact,
    });

    await newInterest.save();
    res.status(201).json(newInterest);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to send interest" });
  }
});

// Get all interests for a specific item (seller can view)
router.get("/:itemId/interests", auth, async (req, res) => {
  try {
    const { itemId } = req.params;
    const interests = await MarketplaceInterest.find({ item: itemId })
      .populate("user", "name email");
    res.json(interests);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch interests" });
  }
});

// Get all listings by the logged-in user, including interests
router.get("/my-listings", auth, async (req, res) => {
  try {
    const items = await MarketplaceItem.find({ user: req.user.id });

    const itemsWithInterests = await Promise.all(
      items.map(async (item) => {
        const interests = await MarketplaceInterest.find({ item: item._id })
          .populate("user", "name email");
        return { ...item.toObject(), interests };
      })
    );

    res.json(itemsWithInterests);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch your listings" });
  }
});

// ✅ DELETE a listing by ID (owner only)
router.delete("/:itemId", auth, async (req, res) => {
  try {
    const { itemId } = req.params;

    const item = await MarketplaceItem.findById(itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    // Only owner can delete
    if (item.user.toString() !== req.user.id) {
      return res.status(403).json({ message: "You are not allowed to delete this item" });
    }

    // Delete all interests for this item
    await MarketplaceInterest.deleteMany({ item: itemId });

    // Delete the item
    await item.deleteOne();

    res.json({ message: "Item deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete item" });
  }
});

module.exports = router;
