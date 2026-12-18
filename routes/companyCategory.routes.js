const express = require("express");
const router = express.Router();

const { protect } = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/authorize.middleware");
const controller = require("../controllers/companyCategory.controller");
const {
  createCompanyCategoryValidation,
  updateCompanyCategoryValidation,
  validate,
} = require("../validators/companyCategory.validator");

// Admin panel -> Company Category (same API as the City Lifestyle panel).
router.use(protect, authorize("admin"));

router.post("/create", createCompanyCategoryValidation, validate, controller.createCompanyCategory);
router.get("/get-all-categories", controller.getAllCompanyCategories);
router.get("/:id", controller.getCompanyCategoryById);
router.put("/:id/update", updateCompanyCategoryValidation, validate, controller.updateCompanyCategory);
router.delete("/:id/delete", controller.deleteCompanyCategory);

module.exports = router;
