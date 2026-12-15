
const express = require("express");
const rateLimit = require("express-rate-limit");

const setupController = require("../controllers/setup.controller");

const {
  uploadOrganisationLogo,
} = require("../middleware/organisationUpload.middleware");

const router = express.Router();

const setupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

router.get(
  "/status",
  setupController.getSetupStatus
);

router.post(
  "/initialize",
  setupLimiter,
  uploadOrganisationLogo.single("logo"),
  setupController.initializeSetup
);

module.exports = router;
