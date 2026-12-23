import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

import {
  APPOINTMENT_STATUSES,
} from "./appointment.model.js";

const AppointmentHistory = sequelize.define(
  "AppointmentHistory",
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

    changedBy: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    action: {
      type: DataTypes.ENUM(
        "CREATED",
        "STATUS_CHANGED",
        "RESCHEDULED",
        "REASSIGNED",
        "SERVICE_ADDED",
        "PRICE_UPDATED",
        "EXPIRED"
      ),
      allowNull: false,
    },

    oldStatus: {
      type: DataTypes.STRING(30),
      allowNull: true,
      validate: {
        isIn: [APPOINTMENT_STATUSES],
      },
    },

    newStatus: {
      type: DataTypes.STRING(30),
      allowNull: false,
      validate: {
        isIn: [APPOINTMENT_STATUSES],
      },
    },

    oldData: {
      type: DataTypes.JSON,
      allowNull: true,
    },

    newData: {
      type: DataTypes.JSON,
      allowNull: true,
    },

    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "appointment_histories",
    timestamps: true,
    underscored: true,
    updatedAt: false,

    indexes: [
      {
        name: "idx_appointment_history_time",
        fields: ["appointment_id", "created_at"],
      },
    ],
  }
);

export default AppointmentHistory;