import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Payment = sequelize.define(
  "Payment",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    invoiceId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      unique: true,
      references: {
        model: "invoices",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    paymentMethod: {
      type: DataTypes.ENUM(
        "CASH",
        "BANK_TRANSFER"
      ),
      allowNull: false,
      validate: {
        isIn: [["CASH", "BANK_TRANSFER"]],
      },
    },

    amount: {
      type: DataTypes.DECIMAL(12, 0),
      allowNull: false,
      validate: {
        isInt: true,
        min: 0,
      },
    },

    transactionCode: {
      type: DataTypes.STRING(100),
      allowNull: true,
      unique: true,
      validate: {
        notEmpty: true,
      },
    },

    confirmedBy: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    paidAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "payments",
    timestamps: true,
    underscored: true,
    updatedAt: false,

    indexes: [
      {
        name: "idx_payments_paid_at",
        fields: ["paid_at"],
      },
      {
        name: "idx_payments_method_date",
        fields: ["payment_method", "paid_at"],
      },
    ],
  }
);

export default Payment;