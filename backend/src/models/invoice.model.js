import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Invoice = sequelize.define(
  "Invoice",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    invoiceCode: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
      },
    },

    appointmentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      unique: true,
      references: {
        model: "appointments",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    totalAmount: {
      type: DataTypes.DECIMAL(12, 0),
      allowNull: false,
      validate: {
        isInt: true,
        min: 0,
      },
    },

    status: {
      type: DataTypes.ENUM("UNPAID", "PAID"),
      allowNull: false,
      defaultValue: "UNPAID",
      validate: {
        isIn: [["UNPAID", "PAID"]],
      },
    },

    createdBy: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "invoices",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        name: "idx_invoices_status_created",
        fields: ["status", "created_at"],
      },
    ],
  }
);

export default Invoice;