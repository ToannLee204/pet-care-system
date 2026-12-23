import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ComboService = sequelize.define(
  "ComboService",
  {
    comboId: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      allowNull: false,
      references: {
        model: "services",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    serviceId: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      allowNull: false,
      references: {
        model: "services",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },
  },
  {
    tableName: "combo_services",
    timestamps: true,
    underscored: true,
    updatedAt: false,

    validate: {
      notSelfReference() {
        if (
          this.comboId != null &&
          this.serviceId != null &&
          Number(this.comboId) === Number(this.serviceId)
        ) {
          throw new Error(
            "A combo cannot contain itself"
          );
        }
      },
    },
  }
);

export default ComboService;