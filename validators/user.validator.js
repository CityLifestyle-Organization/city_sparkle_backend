const { body, validationResult } = require("express-validator");
const {
  mobileCustomValidator,
  toLocalMobileSanitizer,
} = require("../utils/normalizeMobileNumber");

const MOBILE_MESSAGE = "Invalid mobile number (10 digits, with or without 91)";

// Create User (Checker) Validation
// Fields match what user.service.js createUser reads: name, mobile, email
// (optional), password, confirmPassword. Permissions are fixed server-side,
// so they are intentionally not validated here.
const createUserValidation = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .bail()
    .isLength({ min: 2, max: 100 })
    .withMessage("Name must be between 2 and 100 characters"),

  body("mobile")
    .trim()
    .notEmpty()
    .withMessage("Mobile number is required")
    .bail()
    .custom(mobileCustomValidator(MOBILE_MESSAGE))
    .customSanitizer(toLocalMobileSanitizer),

  // Email is optional on the User schema; empty string means "no email".
  body("email")
    .optional({ values: "falsy" })
    .trim()
    .isEmail()
    .withMessage("Invalid email address")
    .normalizeEmail(),

  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .bail()
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters"),

  body("confirmPassword")
    .notEmpty()
    .withMessage("Confirm password is required")
    .bail()
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error("Password and Confirm Password do not match");
      }
      return true;
    }),
];

// Update User (Checker) Validation
// Every field is optional (omit to keep unchanged). Password is only
// validated when provided.
const updateUserValidation = [
  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .bail()
    .isLength({ min: 2, max: 100 })
    .withMessage("Name must be between 2 and 100 characters"),

  body("mobile")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Mobile number is required")
    .bail()
    .custom(mobileCustomValidator(MOBILE_MESSAGE))
    .customSanitizer(toLocalMobileSanitizer),

  // Allowed to be blank (clears the optional email).
  body("email")
    .optional({ values: "falsy" })
    .trim()
    .isEmail()
    .withMessage("Invalid email address")
    .normalizeEmail(),

  body("password")
    .optional({ values: "falsy" })
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters"),

  body("confirmPassword")
    .if(body("password").notEmpty())
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error("Password and Confirm Password do not match");
      }
      return true;
    }),

  body("status")
    .optional()
    .isIn(["active", "inactive"])
    .withMessage('Status must be either "active" or "inactive"'),
];

// Validation Result — same shape as the `validate` in admin.validator.js.
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorList = errors.array();

    return res.status(400).json({
      success: false,
      message: errorList[0].msg,
      errors: errorList,
    });
  }

  next();
};

module.exports = {
  createUserValidation,
  updateUserValidation,
  validate,
};