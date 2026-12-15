
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDirectory = path.resolve(
  __dirname,
  "../../uploads/organisation"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const filename =
      `logo-${Date.now()}-${crypto.randomBytes(8).toString("hex")}${extension}`;

    cb(null, filename);
  },
});

const allowedTypes = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};

const fileFilter = (req, file, cb) => {
  if (!allowedTypes[file.mimetype]) {
    return cb(
      new Error("Only PNG, JPG, JPEG and WebP logos are allowed.")
    );
  }

  const extension = path.extname(file.originalname).toLowerCase();

  if (
    ![".png", ".jpg", ".jpeg", ".webp"].includes(extension)
  ) {
    return cb(new Error("Invalid logo file extension."));
  }

  cb(null, true);
};

const uploadOrganisationLogo = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
  },
});

module.exports = {
  uploadOrganisationLogo,
  uploadDirectory,
};
