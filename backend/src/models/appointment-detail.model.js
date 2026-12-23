import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const AppointmentDetail = sequelize.define(
  "AppointmentDetail",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    appointmentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "appointments",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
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

    serviceName: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notEmpty: true,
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

    detailType: {
      type: DataTypes.ENUM("ORIGINAL", "ADDITIONAL"),
      allowNull: false,
      defaultValue: "ORIGINAL",
    },

    addedBy: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    customerApprovedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "appointment_details",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        name: "uq_appointment_service",
        unique: true,
        fields: ["appointment_id", "service_id"],
      },
    ],

    validate: {
      requireCustomerApproval() {
        if (
          this.detailType === "ADDITIONAL" &&
          !this.customerApprovedAt
        ) {
          throw new Error(
            "Additional service requires customer approval"
          );
        }
      },
    },
  }
);

export default AppointmentDetail;