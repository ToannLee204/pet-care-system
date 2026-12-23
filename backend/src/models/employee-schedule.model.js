import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const EmployeeSchedule = sequelize.define(
  "EmployeeSchedule",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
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

    shiftId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "shifts",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    workDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        isDate: true,
      },
    },

    status: {
      type: DataTypes.ENUM("WORKING", "OFF"),
      allowNull: false,
      defaultValue: "WORKING",
    },

    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "employee_schedules",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        name: "uq_employee_schedule",
        unique: true,
        fields: [
          "employee_id",
          "work_date",
          "shift_id",
        ],
      },
      {
        name: "idx_schedule_date_status",
        fields: ["work_date", "status"],
      },
    ],
  }
);

export default EmployeeSchedule;