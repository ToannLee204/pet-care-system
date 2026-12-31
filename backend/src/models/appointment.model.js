import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

export const APPOINTMENT_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_PROGRESS",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "NO_SHOW",
];

const Appointment = sequelize.define(
  "Appointment",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    appointmentCode: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
      },
    },

    customerId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "customers",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    petId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: {
        model: "pets",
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

    requestedEmployeeId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      references: {
        model: "employees",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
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

    bookingSource: {
      type: DataTypes.ENUM("ONLINE", "WALK_IN", "PHONE"),
      allowNull: false,
      defaultValue: "ONLINE",
    },

    startTime: {
      type: DataTypes.DATE,
      allowNull: false,

      validate: {
        // Kiểm tra thời gian bắt đầu lịch hẹn
        isValidStartTime(value) {
            if (
                !(value instanceof Date) ||
                !Number.isFinite(value.getTime())
            ) {
                throw new Error(
                    "Thời gian bắt đầu không hợp lệ."
                );
            }

            // Database lưu thời gian chính xác đến giây
            if (value.getUTCMilliseconds() !== 0) {
                throw new Error(
                    "Thời gian bắt đầu không được có mili giây."
                );
            }

            // Khách đến trực tiếp có thể được phục vụ ngay
            if (this.bookingSource === "WALK_IN") {
                return;
            }

            // Lịch online và điện thoại phải theo mốc 15 phút
            if (
                value.getUTCMinutes() % 15 !== 0 ||
                value.getUTCSeconds() !== 0
            ) {
                throw new Error(
                    "Thời gian bắt đầu phải theo mốc 15 phút."
                );
            }
        },
      },
    },

    endTime: {
      type: DataTypes.DATE,
      allowNull: false,
    },

    totalDuration: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,

      validate: {
        isInt: true,
        min: 15,

        isMultipleOf15(value) {
          if (Number(value) % 15 !== 0) {
            throw new Error(
              "Total duration must be a multiple of 15 minutes"
            );
          }
        },
      },
    },

    weight: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      validate: {
        min: 0.01,
      },
    },

    furType: {
      type: DataTypes.ENUM("SHORT", "LONG"),
      allowNull: false,
    },

    estimatedPrice: {
      type: DataTypes.DECIMAL(12, 0),
      allowNull: false,
      validate: {
        min: 0,
      },
    },

    totalPrice: {
      type: DataTypes.DECIMAL(12, 0),
      allowNull: false,
      validate: {
        min: 0,
      },
    },

    status: {
      type: DataTypes.ENUM(...APPOINTMENT_STATUSES),
      allowNull: false,
      defaultValue: "PENDING",

      validate: {
        isIn: [APPOINTMENT_STATUSES],
      },
    },

    customerNote: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    cancelReason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    expiredAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    confirmedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    // Thời điểm khách và thú cưng có mặt tại cửa hàng.
    arrivedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
        field: "arrived_at",
    },

    checkedInAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    readyAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    cancelledAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "appointments",
    timestamps: true,
    underscored: true,

    indexes: [
      {
        name: "idx_appointments_employee_time",
        fields: ["employee_id", "start_time"],
      },
      {
        name: "idx_appointments_customer_time",
        fields: ["customer_id", "start_time"],
      },
      {
        name: "idx_appointments_pet_time",
        fields: ["pet_id", "start_time"],
      },
      {
        name: "idx_appointments_status_time",
        fields: ["status", "start_time"],
      },
      {
        name: "idx_appointments_expiration",
        fields: ["status", "expired_at"],
      },
      {
        name: "uq_appointments_assignment",
        unique: true,
        fields: ["id", "employee_id", "pet_id"],
      },
    ],

    validate: {
      validAppointmentTime() {
        if (
          this.startTime == null ||
          this.endTime == null
        ) {
          return;
        }

        const start = new Date(this.startTime).getTime();
        const end = new Date(this.endTime).getTime();

        if (
          !Number.isFinite(start) ||
          !Number.isFinite(end) ||
          end <= start
        ) {
          throw new Error(
            "End time must be greater than start time"
          );
        }

        if (
          this.totalDuration != null &&
          end - start !== Number(this.totalDuration) * 60000
        ) {
          throw new Error(
            "Appointment duration does not match time range"
          );
        }
      },
    },
  }
);

export default Appointment;