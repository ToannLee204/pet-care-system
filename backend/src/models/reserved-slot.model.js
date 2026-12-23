import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ReservedSlot = sequelize.define(
  "ReservedSlot",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    appointmentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },

    employeeId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },

    petId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },

    slotTime: {
      type: DataTypes.DATE,
      allowNull: false,

      validate: {
        isValidSlotTime(value) {
          const date = new Date(value);

          if (
            Number.isNaN(date.getTime()) ||
            date.getUTCMinutes() % 15 !== 0 ||
            date.getUTCSeconds() !== 0 ||
            date.getUTCMilliseconds() !== 0
          ) {
            throw new Error(
              "Slot time must follow 15-minute intervals"
            );
          }
        },
      },
    },
  },
  {
    tableName: "reserved_slots",
    timestamps: true,
    underscored: true,
    updatedAt: false,

    indexes: [
      {
        name: "uq_employee_slot",
        unique: true,
        fields: ["employee_id", "slot_time"],
      },
      {
        name: "uq_pet_slot",
        unique: true,
        fields: ["pet_id", "slot_time"],
      },
    ],
  }
);

export default ReservedSlot;