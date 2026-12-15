
const mongoose = require("mongoose");
const User = require("../models/User.model");
const Organisation = require("../models/Organisation.model");
const authController = require("./auth.controller");
const Counter = require('../models/Counter.model');
const {
  uploadDirectory,
} = require("../middleware/organisationUpload.middleware");

const fs = require("fs/promises");
const path = require("path");

// Check initial setup status
exports.getSetupStatus = async (req, res) => {
  try {
    const organisation = await Organisation.findOne({
      installationKey: "primary",
    }).lean();

    // Raw collection count bypasses User query middleware.
    const userCount = await User.collection.countDocuments({});

    const organisationExists = !!organisation;
    const usersExist = userCount > 0;

    const inconsistent =
      organisationExists !== usersExist;

    res.status(200).json({
      status: "success",
      data: {
        setupRequired: !organisationExists && !usersExist,
        organisationExists,
        usersExist,
        inconsistent,
        setupComplete: organisationExists && usersExist,
      },
    });
  } catch (error) {
    console.error("Setup status error:", error);

    res.status(500).json({
      status: "error",
      message: "Unable to check setup status.",
    });
  }
};

// Initialize organisation and first administrator
exports.initializeSetup = async (req, res) => {
  let organisation = null;
  let admin = null;
  let counterCreated = false;

  try {
    const {
      organisationName,
      organisationEmail,
      organisationPhone,
      website,
      street,
      city,
      state,
      country,
      postalCode,
      timezone,
      employeeIdPrefix,
      name,
      email,
      password,
      phone,
      department,
      position,
    } = req.body;

    // -----------------------------------------
    // 1. VALIDATION
    // -----------------------------------------

    const requiredFields = {
      organisationName,
      organisationEmail,
      name,
      email,
      password,
      department,
      position,
    };

    for (const [key, value] of Object.entries(requiredFields)) {
      if (!value || !String(value).trim()) {
        return res.status(400).json({
          status: "error",
          message: `${key} is required.`,
        });
      }
    }

    if (password.length < 8) {
      return res.status(400).json({
        status: "error",
        message: "Password must contain at least 8 characters.",
      });
    }

    const prefix = String(employeeIdPrefix || "").trim();

    if (prefix.length > 20) {
      return res.status(400).json({
        status: "error",
        message: "Employee ID prefix cannot exceed 20 characters.",
      });
    }

    // -----------------------------------------
    // 2. INITIALIZE MODEL INDEXES
    // -----------------------------------------

    await Organisation.init();
    await User.init();
    await Counter.init();

    // -----------------------------------------
    // 3. CHECK EXISTING SETUP
    // -----------------------------------------

    const existingOrganisation = await Organisation.findOne();
    const existingUser = await User.findOne();

    if (existingOrganisation || existingUser) {
      return res.status(400).json({
        status: "error",
        message: "Initial setup has already been completed.",
      });
    }

    // -----------------------------------------
    // 4. CREATE ORGANISATION
    // -----------------------------------------

    organisation = await Organisation.create({
      installationKey: "primary",
      name: organisationName,
      email: organisationEmail,
      phone: organisationPhone || phone,
      website,

      logo: req.file
        ? `/uploads/organisation/${req.file.filename}`
        : null,

      address: {
        street: street || "",
        city: city || "",
        state: state || "",
        country: country || "India",
        postalCode: postalCode || "",
      },

      timezone: timezone || "Asia/Kolkata",
    });

    // -----------------------------------------
    // 5. CREATE SUPER ADMIN
    // -----------------------------------------

    admin = await User.create({
      employeeId: `${prefix}1`,
      name,
      email,
      password,
      phone,
      department,
      position,
      role: "super_admin",
      status: "active",
    });

    // -----------------------------------------
    // 6. CREATE EMPLOYEE ID COUNTER
    // -----------------------------------------

    await Counter.create({
      _id: "employeeId",
      seq: 1,
      prefix,
    });

    counterCreated = true;

    // -----------------------------------------
    // 7. RETURN AUTHENTICATION TOKEN
    // -----------------------------------------

    return authController.createSendToken(admin, 201, res);

  } catch (error) {
    console.error("Initial setup error:", error);

    // -----------------------------------------
    // 8. CLEANUP RECORDS CREATED IN THIS ATTEMPT
    // -----------------------------------------

    try {
      if (counterCreated) {
        await Counter.deleteOne({ _id: "employeeId" });
      }

      if (admin) {
        await User.deleteOne({ _id: admin._id });
      }

      if (organisation) {
        await Organisation.deleteOne({ _id: organisation._id });
      }

    } catch (cleanupError) {
      console.error("Setup cleanup error:", cleanupError);
    }

    // Preserve your uploaded-logo cleanup logic here if applicable.
    // Delete only the logo uploaded by this failed setup attempt.

    return res.status(500).json({
      status: "error",
      message: "Error initializing organisation.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

const removeUploadedFile = async () => {
  if (uploadedFile) {
    await fs.unlink(uploadedFile).catch(() => {});
    uploadedFile = null;
  }
};