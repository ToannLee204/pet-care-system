import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const shiftTimePattern =
  /^([01]\d|2[0-3]):(00|15|30|45)(:00)?$/;

const Shift = sequelize.define(
  "Shift",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
      },
    },

    startTime: {
      type: DataTypes.TIME,
      allowNull: false,
      validate: {
        isValidShiftTime(value) {
          if (!shiftTimePattern.test(value)) {
            throw new Error(
              "Start time must follow 15-minute intervals"
            );
          }
        },
      },
    },

    endTime: {
      type: DataTypes.TIME,
      allowNull: false,
      validate: {
        isValidShiftTime(value) {
          if (!shiftTimePattern.test(value)) {
            throw new Error(
              "End time must follow 15-minute intervals"
            );
          }
        },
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
    tableName: "shifts",
    timestamps: true,
    underscored: true,
    paranoid: true,

    validate: {
      validTimeRange() {
        if (
          shiftTimePattern.test(this.startTime) &&
          shiftTimePattern.test(this.endTime) &&
          this.startTime.slice(0, 5) >=
            this.endTime.slice(0, 5)
        ) {
          throw new Error(
            "End time must be greater than start time"
          );
        }
      },
    },
  }
);

export default Shift;