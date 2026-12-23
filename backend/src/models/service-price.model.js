import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ServicePrice = sequelize.define(
  "ServicePrice",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    serviceId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "services",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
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

    furType: {
      type: DataTypes.ENUM("SHORT", "LONG"),
      allowNull: false,
    },

    minWeight: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
      },
    },

    maxWeight: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: true,
      validate: {
        min: 0,
      },
    },

    price: {
      type: DataTypes.DECIMAL(12, 0),
      allowNull: false,
      validate: {
        min: 0,
      },
    },

    duration: {
      type: DataTypes.SMALLINT.UNSIGNED,
      allowNull: false,
      validate: {
        isInt: true,
        min: 15,

        isMultipleOf15(value) {
          if (Number(value) % 15 !== 0) {
            throw new Error(
              "Duration must be a multiple of 15 minutes"
            );
          }
        },
      },
    },

    status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      allowNull: false,
      defaultValue: "ACTIVE",
    },
  },
  {
    tableName: "service_prices",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        name: "uq_service_price_condition",
        unique: true,
        fields: [
          "service_id",
          "pet_type_id",
          "fur_type",
          "min_weight",
        ],
      },
    ],

    validate: {
      validWeightRange() {
        if (
          this.maxWeight != null &&
          this.minWeight != null &&
          Number(this.maxWeight) <= Number(this.minWeight)
        ) {
          throw new Error(
            "Maximum weight must be greater than minimum weight"
          );
        }
      },
    },
  }
);

export default ServicePrice;