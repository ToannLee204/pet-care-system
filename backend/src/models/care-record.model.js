import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const CareRecord = sequelize.define(
  "CareRecord",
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

    employeeId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "employees",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    content: {
      type: DataTypes.TEXT,
      allowNull: false,

      validate: {
        notBlank(value) {
          if (!value.trim()) {
            throw new Error(
              "Care record content cannot be empty"
            );
          }
        },
      },
    },

    isPublic: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: "care_records",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        name: "idx_care_records_appointment_time",
        fields: ["appointment_id", "created_at"],
      },
      {
        name: "idx_care_records_employee_time",
        fields: ["employee_id", "created_at"],
      },
    ],
  }
);

export default CareRecord;