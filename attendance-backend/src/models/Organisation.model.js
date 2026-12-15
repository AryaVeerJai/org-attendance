
const mongoose = require("mongoose");

const organisationSchema = new mongoose.Schema(
  {
    // Fixed identifier: only one organisation per installation.
    installationKey: {
      type: String,
      default: "primary",
      unique: true,
      immutable: true,
    },

    name: {
      type: String,
      required: [true, "Organisation name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Organisation email is required"],
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    logo: {
      type: String,
      default: null,
    },

    website: {
      type: String,
      trim: true,
    },

    address: {
      street: String,
      city: String,
      state: String,
      country: {
        type: String,
        default: "India",
      },
      postalCode: String,
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },

    workingDays: {
      type: [Number],
      default: [1, 2, 3, 4, 5],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "Organisation",
  organisationSchema
);
