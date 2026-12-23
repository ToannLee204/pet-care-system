import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Breed = sequelize.define(
  "Breed",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    petTypeId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "pet_types",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      allowNull: false,
      defaultValue: "ACTIVE",
    },
  },
  {
    tableName: "breeds",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        name: "uq_breeds_pet_type_name",
        unique: true,
        fields: ["pet_type_id", "name"],
      },
    ],
  }
);

export default Breed;