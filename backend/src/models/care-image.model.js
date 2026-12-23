import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const CareImage = sequelize.define(
  "CareImage",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    careRecordId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "care_records",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },

    imageUrl: {
      type: DataTypes.STRING(500),
      allowNull: false,

      validate: {
        len: [1, 500],

        notBlank(value) {
          if (!value.trim()) {
            throw new Error(
              "Image URL cannot be empty"
            );
          }
        },
      },
    },

    imageType: {
      type: DataTypes.ENUM(
        "BEFORE",
        "DURING",
        "AFTER"
      ),
      allowNull: false,

      validate: {
        isIn: [["BEFORE", "DURING", "AFTER"]],
      },
    },
  },
  {
    tableName: "care_images",
    timestamps: true,
    underscored: true,
    updatedAt: false,

    indexes: [
      {
        name: "idx_care_images_record_type",
        fields: ["care_record_id", "image_type"],
      },
    ],
  }
);

export default CareImage;